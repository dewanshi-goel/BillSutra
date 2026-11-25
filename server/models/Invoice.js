const mongoose = require('mongoose');
const { GST_RATES, INVOICE_STATUS } = require('../utils/constants');

/*
 * WHY LINE ITEMS ARE EMBEDDED (and clients/payments are referenced):
 *  - A line item has no life outside its invoice. It is always read together with the invoice
 *    (detail page, PDF), so embedding gives one read and no $lookup.
 *  - Name, rate and GST rate are FROZEN here. If the catalog price changes next year,
 *    last year's invoice must still show what the customer was actually charged.
 *  - Line items are bounded (tens, not millions), so the 16 MB document limit is never a risk.
 *  - A client is shared by many invoices and changes independently, so it is REFERENCED.
 *    Payments are an unbounded, growing list that is queried on its own (reports), so they are REFERENCED too.
 *
 * WHY seller/buyer SNAPSHOTS:
 *  An invoice is a legal document. If the client later moves or changes GSTIN, the old invoice
 *  must keep the details it was issued with. We keep a `client` reference only for linking and filtering.
 */
const lineItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    hsnSac: { type: String, trim: true },
    quantity: { type: Number, required: true, min: 0.001 },
    rate: { type: Number, required: true, min: 0 },
    discountPercent: { type: Number, default: 0, min: 0, max: 100 },
    gstRate: {
      type: Number,
      required: true,
      validate: { validator: (v) => GST_RATES.includes(v), message: 'Invalid GST rate' },
    },
    // Computed by the server (utils/gst.js) and stored so reports never recompute them.
    amount: Number, discountAmount: Number, taxableValue: Number, taxAmount: Number, lineTotal: Number,
  },
  { _id: false } // line items don't need their own ids
);

const partySchema = new mongoose.Schema(
  { name: String, email: String, phone: String, gstin: String, address: String, state: String },
  { _id: false }
);

const invoiceSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'Client', required: true },

    invoiceNumber: { type: String, required: true },
    financialYear: { type: String, required: true },
    issueDate: { type: Date, required: true },
    dueDate: { type: Date, required: true },

    seller: partySchema,
    buyer: partySchema,
    isInterState: { type: Boolean, required: true }, // true -> IGST, false -> CGST + SGST

    lineItems: {
      type: [lineItemSchema],
      validate: { validator: (v) => v.length > 0, message: 'At least one line item is required' },
    },

    subtotal: { type: Number, required: true },      // sum of qty * rate
    discountTotal: { type: Number, required: true },
    taxableTotal: { type: Number, required: true },  // subtotal - discount
    cgst: { type: Number, default: 0 },
    sgst: { type: Number, default: 0 },
    igst: { type: Number, default: 0 },
    grandTotal: { type: Number, required: true },
    amountPaid: { type: Number, default: 0 },        // updated by the payment stage

    status: { type: String, enum: Object.values(INVOICE_STATUS), default: INVOICE_STATUS.DRAFT },
    notes: { type: String, trim: true },
    sentAt: Date,
    cancelledAt: Date,
    lastReminderAt: Date, // when the last overdue reminder email was sent (stops daily spamming)

    // Soft delete keeps the invoice number reserved, so numbers are never reused.
    isDeleted: { type: Boolean, default: false },
    deletedAt: Date,
  },
  { timestamps: true, id: false }
);

// Two invoices of one business can never share a number. (Different owners may.)
invoiceSchema.index({ owner: 1, invoiceNumber: 1 }, { unique: true });
// Serves "overdue / unpaid invoices of this owner by due date" (cron job + list filters).
invoiceSchema.index({ owner: 1, status: 1, dueDate: 1 });
// Serves date-range reports and the dashboard.
invoiceSchema.index({ owner: 1, issueDate: -1 });

// Not stored: always derived, so it can never go out of sync with grandTotal/amountPaid.
invoiceSchema.virtual('balanceDue').get(function () {
  return Math.round((this.grandTotal - this.amountPaid + Number.EPSILON) * 100) / 100;
});

invoiceSchema.set('toJSON', {
  virtuals: true,
  transform: (_doc, ret) => { delete ret.__v; return ret; },
});

module.exports = mongoose.model('Invoice', invoiceSchema);