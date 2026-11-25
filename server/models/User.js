const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const { ROLES, STATES, GSTIN_REGEX } = require('../utils/constants');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },

    // select:false means the hash is never returned unless explicitly requested.
    passwordHash: { type: String, required: true, select: false },

    role: { type: String, enum: Object.values(ROLES), default: ROLES.OWNER },

    // Multi-tenancy: an accountant points to the owner whose data they may read.
    // For owners this stays null, and the middleware derives req.ownerId from it.
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },

    business: {
      name: { type: String, trim: true },
      gstin: { type: String, uppercase: true, trim: true, match: GSTIN_REGEX },
      address: { type: String, trim: true },
      state: { type: String, enum: STATES },
      logo: { type: String }, // optional URL (kept simple: no file uploads)
    },

    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// Never leak the hash in JSON output.
userSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.passwordHash;
    delete ret.__v;
    return ret;
  },
});

// Instance method: compare a plain password with the stored hash.
userSchema.methods.comparePassword = function (plain) {
  return bcrypt.compare(plain, this.passwordHash);
};

// Static helper: 10 salt rounds is a sensible cost/speed balance.
userSchema.statics.hashPassword = (plain) => bcrypt.hash(plain, 10);

module.exports = mongoose.model('User', userSchema);