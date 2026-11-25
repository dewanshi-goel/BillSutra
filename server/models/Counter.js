const mongoose = require('mongoose');

// One document per (owner, financial year) that remembers the last invoice number used.
const counterSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  financialYear: { type: String, required: true },
  seq: { type: Number, default: 0 },
});
counterSchema.index({ owner: 1, financialYear: 1 }, { unique: true });

module.exports = mongoose.model('Counter', counterSchema);