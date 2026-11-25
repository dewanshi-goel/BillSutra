// Last middleware in the chain. All errors end up here, so the format stays consistent.
exports.notFound = (req, _res, next) => {
  const err = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  err.statusCode = 404;
  next(err);
};

exports.errorHandler = (err, _req, res, _next) => {
  let status = err.statusCode || 500;
  let message = err.message || 'Server error';
  let errors = err.errors || null;

  if (err.name === 'ValidationError') {            // Mongoose schema validation
    status = 422;
    errors = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    message = 'Validation failed';
  } else if (err.name === 'CastError') {            // malformed ObjectId
    status = 400;
    message = `Invalid ${err.path}`;
  } else if (err.code === 11000) {                  // unique index violation
    status = 409;
    message = `Duplicate value for: ${Object.keys(err.keyValue).join(', ')}`;
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    status = 401;
    message = 'Invalid or expired token. Please log in again.';
  }

  if (status === 500 && process.env.NODE_ENV !== 'production') console.error(err);
  res.status(status).json({ success: false, message, errors });
};