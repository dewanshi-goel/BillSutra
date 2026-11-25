const mongoose = require('mongoose');
const { STATES, GSTIN_REGEX } = require('../utils/constants');

const clientSchema = new mongoose.Schema(
  {
    // Multi-tenancy key: every query in the controllers filters by this field.
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },

    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true }, // needed for reminder emails
    phone: { type: String, trim: true },
    gstin: { type: String, uppercase: true, trim: true, match: GSTIN_REGEX }, // optional (B2C clients have none)
    address: { type: String, trim: true },
    state: { type: String, required: true, enum: STATES }, // decides CGST+SGST vs IGST on invoices

    // SOFT DELETE: invoices will reference clients, so a hard delete would leave
    // invoices pointing at nothing. We flag the row instead and hide it from lists.
    isDeleted: { type: Boolean, default: false },
    deletedAt: { type: Date },
  },
  { timestamps: true }
);

// Speeds up the most common query: "this owner's active clients, sorted by name".
clientSchema.index({ owner: 1, isDeleted: 1, name: 1 });

module.exports = mongoose.model('Client', clientSchema);