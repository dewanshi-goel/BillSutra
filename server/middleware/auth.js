const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { ROLES } = require('../utils/constants');

// 1) Authentication: who are you?
exports.protect = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.split(' ')[1] : null;
  if (!token) throw new ApiError(401, 'Not authenticated. Please log in.');

  const decoded = jwt.verify(token, process.env.JWT_SECRET); // throws on bad/expired token
  const user = await User.findById(decoded.id);
  if (!user || !user.isActive) throw new ApiError(401, 'User no longer exists or is deactivated.');

  req.user = user;
  // Data isolation key: every query in later stages filters by req.ownerId.
  // Owner -> their own _id; Accountant -> the owner who created them.
  req.ownerId = user.role === ROLES.OWNER ? user._id : user.ownerId;
  next();
});

// 2) Authorization: what are you allowed to do?
// Usage: router.post('/', protect, authorize('owner'), handler)
exports.authorize = (...roles) => (req, _res, next) => {
  if (!roles.includes(req.user.role)) {
    return next(new ApiError(403, 'You do not have permission to perform this action.'));
  }
  next();
};