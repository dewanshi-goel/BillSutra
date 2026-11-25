const Item = require('../models/Item');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendPaginated } = require('../utils/response');
const { getPagination, escapeRegex } = require('../utils/pagination');

const FIELDS = ['name', 'description', 'hsnSac', 'price', 'gstRate'];
const pick = (body) => FIELDS.reduce((o, k) => (body[k] !== undefined ? { ...o, [k]: body[k] } : o), {});

const findOwned = async (req) => {
  const item = await Item.findOne({ _id: req.params.id, owner: req.ownerId });
  if (!item) throw new ApiError(404, 'Item not found');
  return item;
};

// GET /api/items?q=&page=&limit=
exports.list = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter = { owner: req.ownerId };
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(String(req.query.q).trim()), 'i');
    filter.$or = [{ name: rx }, { hsnSac: rx }];
  }
  const [items, total] = await Promise.all([
    Item.find(filter).sort('name').skip(skip).limit(limit),
    Item.countDocuments(filter),
  ]);
  sendPaginated(res, items, { total, page, limit });
});

exports.getOne = asyncHandler(async (req, res) => sendSuccess(res, await findOwned(req)));

exports.create = asyncHandler(async (req, res) => {
  const item = await Item.create({ ...pick(req.body), owner: req.ownerId });
  sendSuccess(res, item, 'Item created', 201);
});

exports.update = asyncHandler(async (req, res) => {
  const item = await findOwned(req);
  Object.assign(item, pick(req.body));
  await item.save();
  sendSuccess(res, item, 'Item updated');
});

// HARD delete is safe here: the catalog is only a convenience for filling invoice forms.
// An invoice stores its OWN copy of name, price and tax rate (see the invoice stage),
// so removing a catalog item can never change an old invoice.
exports.remove = asyncHandler(async (req, res) => {
  const item = await findOwned(req);
  await item.deleteOne();
  sendSuccess(res, null, 'Item deleted');
});