const mongoose = require('mongoose');

// Payments are REFERENCED (not embedded) because the list grows without limit,
// and reports query payments on their own (by date, by owner), independent of invoices.
const paymentSchema = new mongoose.Schema(
  {
    invoice: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice', required: true },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true, min: 0.01 },
    date: { type: Date, required: true },
    mode: { type: String, enum: ['UPI', 'Cash', 'Bank', 'Cheque'], required: true },
    reference: { type: String, trim: true }, // UPI id, cheque number, bank reference...
  },
  { timestamps: true }
);

paymentSchema.index({ invoice: 1, date: -1 }); // payments of one invoice
paymentSchema.index({ owner: 1, date: -1 });   // payments of one business by date

module.exports = mongoose.model('Payment', paymentSchema);