// Wraps async controllers so a rejected promise reaches the error middleware.
// This avoids try/catch in every controller.
module.exports = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);