// Custom error carrying an HTTP status. The central error handler turns it into JSON.
class ApiError extends Error {
  constructor(statusCode, message, errors = null) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
  }
}
module.exports = ApiError;