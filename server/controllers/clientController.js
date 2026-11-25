const Client = require('../models/Client');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendPaginated } = require('../utils/response');
const { getPagination, escapeRegex } = require('../utils/pagination');

// Whitelist of editable fields. Never spread req.body into the model:
// a client could otherwise send { owner: "<someone else>" } (mass assignment attack).
const FIELDS = ['name', 'email', 'phone', 'gstin', 'address', 'state'];
const pick = (body) => FIELDS.reduce((o, k) => (body[k] !== undefined ? { ...o, [k]: body[k] } : o), {});

// Finds ONE active client that belongs to the logged-in owner's business.
// Returns 404 (not 403) for other owners' records so we don't reveal they exist.
const findOwned = async (req) => {
  const client = await Client.findOne({ _id: req.params.id, owner: req.ownerId, isDeleted: false });
  if (!client) throw new ApiError(404, 'Client not found');
  return client;
};

// GET /api/clients?q=&page=&limit=
exports.list = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter = { owner: req.ownerId, isDeleted: false };

  if (req.query.q) {
    const rx = new RegExp(escapeRegex(String(req.query.q).trim()), 'i'); // case-insensitive
    filter.$or = [{ name: rx }, { email: rx }, { phone: rx }];
  }

  // Run the page query and the count together instead of one after the other.
  const [clients, total] = await Promise.all([
    Client.find(filter).sort('name').skip(skip).limit(limit),
    Client.countDocuments(filter),
  ]);
  sendPaginated(res, clients, { total, page, limit });
});

// GET /api/clients/:id
exports.getOne = asyncHandler(async (req, res) => sendSuccess(res, await findOwned(req)));

// POST /api/clients
exports.create = asyncHandler(async (req, res) => {
  const client = await Client.create({ ...pick(req.body), owner: req.ownerId });
  sendSuccess(res, client, 'Client created', 201);
});

// PUT /api/clients/:id
exports.update = asyncHandler(async (req, res) => {
  const client = await findOwned(req);
  Object.assign(client, pick(req.body));
  await client.save(); // save() re-runs schema validation
  sendSuccess(res, client, 'Client updated');
});

// DELETE /api/clients/:id  -> soft delete
exports.remove = asyncHandler(async (req, res) => {
  const client = await findOwned(req);
  client.isDeleted = true;
  client.deletedAt = new Date();
  await client.save();
  sendSuccess(res, null, 'Client deleted');
});