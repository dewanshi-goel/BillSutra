// Every successful response has the same shape: { success, message, data }
exports.sendSuccess = (res, data = null, message = 'OK', statusCode = 200) =>
  res.status(statusCode).json({ success: true, message, data });

// List endpoints add a "meta" block so the frontend can draw pagination.
exports.sendPaginated = (res, data, { total, page, limit }, message = 'OK') =>
  res.status(200).json({
    success: true,
    message,
    data,
    meta: { total, page, limit, pages: Math.ceil(total / limit) },
  });