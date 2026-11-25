const mongoose = require('mongoose');
const Invoice = require('../models/Invoice');
const Payment = require('../models/Payment');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const { round2 } = require('../utils/gst');
const { INVOICE_STATUS: S } = require('../utils/constants');

const PAYABLE = [S.SENT, S.PARTIAL, S.OVERDUE]; // a Draft, Paid or Cancelled invoice cannot take payment

// POST /api/payments   (owner only)
exports.create = asyncHandler(async (req, res) => {
  const { invoiceId, amount, date, mode, reference } = req.body;
  const amt = round2(amount);

  // OVERPAYMENT GUARD: the rule "amountPaid + amt <= grandTotal" is part of the update filter itself.
  // The check and the increment happen in ONE atomic database operation, so two simultaneous payments
  // cannot both pass the check and push the total over the limit (a read-then-write would allow that).
  // The 0.001 tolerance absorbs floating-point error.
  const invoice = await Invoice.findOneAndUpdate(
    {
      _id: invoiceId, owner: req.ownerId, isDeleted: false, status: { $in: PAYABLE },
      $expr: { $lte: [{ $add: ['$amountPaid', amt] }, { $add: ['$grandTotal', 0.001] }] },
    },
    { $inc: { amountPaid: amt } },
    { new: true }
  );

  if (!invoice) {
    // The filter matched nothing: work out which rule failed so the message is useful.
    const existing = await Invoice.findOne({ _id: invoiceId, owner: req.ownerId, isDeleted: false });
    if (!existing) throw new ApiError(404, 'Invoice not found');
    if (!PAYABLE.includes(existing.status)) throw new ApiError(400, `Cannot record a payment on a ${existing.status} invoice`);
    throw new ApiError(400, `Payment exceeds the balance due (Rs. ${existing.balanceDue})`);
  }

  let payment;
  try {
    payment = await Payment.create({ invoice: invoice._id, owner: req.ownerId, amount: amt, date, mode, reference });
  } catch (err) {
    await Invoice.updateOne({ _id: invoice._id }, { $inc: { amountPaid: -amt } }); // undo the increment
    throw err;
  }

  // Status follows the balance: fully paid -> Paid; otherwise stay Overdue if the due date has passed.
  const balance = round2(invoice.grandTotal - invoice.amountPaid);
  const status = balance <= 0 ? S.PAID : invoice.dueDate < new Date() ? S.OVERDUE : S.PARTIAL;
  await Invoice.updateOne({ _id: invoice._id }, { $set: { status } });
  invoice.status = status;

  sendSuccess(res, { payment, invoice }, 'Payment recorded', 201);
});

// GET /api/payments?invoice=<id>   (owner and accountant)
exports.list = asyncHandler(async (req, res) => {
  const { invoice } = req.query;
  if (!mongoose.isValidObjectId(invoice)) throw new ApiError(400, 'invoice query parameter is required');
  const payments = await Payment.find({ owner: req.ownerId, invoice }).sort('-date -createdAt');
  sendSuccess(res, payments);
});