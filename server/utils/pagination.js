// Reads ?page=&limit= safely. limit is capped at 100 so nobody can request the whole collection.
exports.getPagination = (query) => {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 10, 1), 100);
  return { page, limit, skip: (page - 1) * limit };
};

// User search text goes into a RegExp, so special characters must be escaped.
// Otherwise a search for "(" would crash the query or allow regex abuse.
exports.escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');