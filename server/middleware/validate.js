const { validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

// Put after a validator chain. Converts failures into one 422 response.
module.exports = (req, _res, next) => {
  const result = validationResult(req);
  if (result.isEmpty()) return next();
  const errors = result.array().map((e) => ({ field: e.path, message: e.msg }));
  next(new ApiError(422, 'Validation failed', errors));
};