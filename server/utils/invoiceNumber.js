const Counter = require('../models/Counter');

// Atomic increment: findOneAndUpdate with $inc is a single operation inside MongoDB,
// so two invoices created at the same moment can never receive the same number.
// (Counting existing invoices and adding 1 would NOT be safe: both requests could read the same count.)
// upsert:true creates the counter on the first invoice of a new financial year,
// which restarts numbering at 0001 automatically.
exports.nextSequence = async (owner, financialYear) => {
  const counter = await Counter.findOneAndUpdate(
    { owner, financialYear },
    { $inc: { seq: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
  return counter.seq;
};

// "2026-27", 1 -> "INV-2026-27-0001"
exports.formatInvoiceNumber = (financialYear, seq) =>
  `INV-${financialYear}-${String(seq).padStart(4, '0')}`;