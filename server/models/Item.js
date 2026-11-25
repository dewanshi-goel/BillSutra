const mongoose = require('mongoose');
const { GST_RATES } = require('../utils/constants');

const itemSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    hsnSac: { type: String, required: true, trim: true }, // HSN for goods, SAC for services
    price: { type: Number, required: true, min: 0 },       // default price in INR
    gstRate: {
      type: Number,
      required: true,
      // Mongoose "enum" only works for strings, so numeric slabs use a custom validator.
      validate: { validator: (v) => GST_RATES.includes(v), message: 'GST rate must be 0, 5, 12, 18 or 28' },
    },
  },
  { timestamps: true }
);

itemSchema.index({ owner: 1, name: 1 });

module.exports = mongoose.model('Item', itemSchema);