const cron = require('node-cron');
const Invoice = require('../models/Invoice');
const { sendReminderEmail } = require('./emailService');
const { INVOICE_STATUS: S } = require('../utils/constants');

/*
 * The daily job. Two steps:
 *  1. Flip Sent / Partially Paid invoices whose due date has passed to "Overdue".
 *  2. Email a reminder for overdue invoices, at most once every 3 days per invoice.
 * `ownerId` is optional: the cron runs for EVERY business, the dashboard button for the logged-in one.
 */
exports.runOverdueJob = async (ownerId) => {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0); // due dates are stored at UTC midnight
  const scope = { isDeleted: false, ...(ownerId ? { owner: ownerId } : {}) };

  // One bulk update instead of looping over invoices: the index (owner, status, dueDate) serves this query.
  const marked = await Invoice.updateMany(
    { ...scope, status: { $in: [S.SENT, S.PARTIAL] }, dueDate: { $lt: today } },
    { $set: { status: S.OVERDUE } }
  );

  const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
  const toRemind = await Invoice.find({
    ...scope, status: S.OVERDUE,
    $or: [{ lastReminderAt: null }, { lastReminderAt: { $lt: threeDaysAgo } }], // null also matches "never reminded"
  });

  const result = { markedOverdue: marked.modifiedCount, remindersSent: 0, remindersLogged: 0, failed: 0 };
  for (const inv of toRemind) {
    if (!inv.buyer?.email) continue;
    try {
      const outcome = await sendReminderEmail(inv);
      if (outcome === 'sent') {
        await Invoice.updateOne({ _id: inv._id }, { $set: { lastReminderAt: new Date() } });
        result.remindersSent += 1;
      } else {
        result.remindersLogged += 1; // dry run: not recorded, so a real send can happen later
      }
    } catch (err) {
      result.failed += 1;
      console.error(`Reminder failed for ${inv.invoiceNumber}:`, err.message);
    }
  }
  return result;
};

// Runs every day at 9:00 AM India time.  Cron format: minute hour day-of-month month day-of-week
exports.startCron = () => {
  cron.schedule(
    '0 9 * * *',
    () => exports.runOverdueJob().then((r) => console.log('Overdue job finished:', r)).catch((e) => console.error('Overdue job error:', e)),
    { timezone: 'Asia/Kolkata' }
  );
  console.log('Cron scheduled: overdue check daily at 09:00 IST');
};