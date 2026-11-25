const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const { ROLES } = require('../utils/constants');

// Access token carries only the user id; role and owner are re-read from the DB on each request,
// so a role change or deactivation takes effect immediately.
const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '1d' });

// POST /api/auth/register  (creates an OWNER)
exports.register = asyncHandler(async (req, res) => {
  const { name, email, password, businessName, state, gstin, address } = req.body;

  if (await User.findOne({ email })) throw new ApiError(409, 'Email is already registered');

  const user = await User.create({
    name,
    email,
    passwordHash: await User.hashPassword(password),
    role: ROLES.OWNER,
    business: { name: businessName, state, gstin: gstin || undefined, address },
  });

  sendSuccess(res, { token: signToken(user._id), user }, 'Registration successful', 201);
});

// POST /api/auth/login
exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  // passwordHash is select:false, so request it explicitly here.
  const user = await User.findOne({ email }).select('+passwordHash');
  // Same message for both failures so attackers cannot discover registered emails.
  if (!user || !(await user.comparePassword(password))) {
    throw new ApiError(401, 'Invalid email or password');
  }
  if (!user.isActive) throw new ApiError(403, 'Account is deactivated');

  sendSuccess(res, { token: signToken(user._id), user }, 'Login successful');
});

// POST /api/auth/logout
// JWTs are stateless, so the real logout is the client deleting the token.
// This endpoint exists for API symmetry (and as a hook for a token blacklist later).
exports.logout = (_req, res) => sendSuccess(res, null, 'Logged out');

// GET /api/auth/me
exports.getMe = asyncHandler(async (req, res) => sendSuccess(res, req.user));

// PUT /api/auth/profile  (owner updates profile + business details)
exports.updateProfile = asyncHandler(async (req, res) => {
  const { name, businessName, gstin, address, state, logo } = req.body;
  const user = req.user;

  if (name !== undefined) user.name = name;
  if (businessName !== undefined) user.business.name = businessName;
  if (gstin !== undefined) user.business.gstin = gstin || undefined;
  if (address !== undefined) user.business.address = address;
  if (state !== undefined) user.business.state = state;
  if (logo !== undefined) user.business.logo = logo;

  await user.save();
  sendSuccess(res, user, 'Profile updated');
});

// POST /api/auth/accountants  (owner creates a read-only accountant)
exports.createAccountant = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  if (await User.findOne({ email })) throw new ApiError(409, 'Email is already registered');

  const accountant = await User.create({
    name,
    email,
    passwordHash: await User.hashPassword(password),
    role: ROLES.ACCOUNTANT,
    ownerId: req.user._id, // links the accountant to this owner's data
  });
  sendSuccess(res, accountant, 'Accountant created', 201);
});

// GET /api/auth/accountants
exports.listAccountants = asyncHandler(async (req, res) => {
  const list = await User.find({ ownerId: req.user._id, role: ROLES.ACCOUNTANT }).sort('-createdAt');
  sendSuccess(res, list);
});