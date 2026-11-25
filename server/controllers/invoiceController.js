const mongoose = require('mongoose');
const Invoice = require('../models/Invoice');
const Client = require('../models/Client');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { streamInvoicePdf } = require('../services/pdfService');
const { sendSuccess, sendPaginated } = require('../utils/response');
const { getPagination, escapeRegex } = require('../utils/pagination');
const { calculateInvoice, getFinancialYear } = require('../utils/gst');
const { nextSequence, formatInvoiceNumber } = require('../utils/invoiceNumber');
const { INVOICE_STATUS: S } = require('../utils/constants');

// Active (not soft-deleted) invoice of THIS business, or 404.
const findOwned = async (req) => {
  const invoice = await Invoice.findOne({ _id: req.params.id, owner: req.ownerId, isDeleted: false });
  if (!invoice) throw new ApiError(404, 'Invoice not found');
  return invoice;
};

/*
 * Turns the request body into everything an invoice needs.
 * Totals sent by the browser are IGNORED: the server recalculates them from quantity, rate,
 * discount and GST rate, so nobody can tamper with an amount by editing the request.
 */
const buildInvoiceData = async (req, body) => {
  const [client, seller] = await Promise.all([
    Client.findOne({ _id: body.clientId, owner: req.ownerId, isDeleted: false }),
    User.findById(req.ownerId),
  ]);
  if (!client) throw new ApiError(404, 'Client not found');
  if (!seller.business?.state) throw new ApiError(400, 'Set your business state in Profile before creating invoices');

  const items = body.lineItems.map((l) => ({
    name: l.name, description: l.description, hsnSac: l.hsnSac,
    quantity: l.quantity, rate: l.rate, discountPercent: l.discountPercent || 0, gstRate: l.gstRate,
  }));
  const calc = calculateInvoice(items, seller.business.state, client.state);

  return {
    client: client._id,
    issueDate: body.issueDate,
    dueDate: body.dueDate,
    notes: body.notes,
    seller: { name: seller.business.name, email: seller.email, gstin: seller.business.gstin, address: seller.business.address, state: seller.business.state },
    buyer: { name: client.name, email: client.email, phone: client.phone, gstin: client.gstin, address: client.address, state: client.state },
    ...calc,
  };
};

// GET /api/invoices?status=&client=&from=&to=&q=&page=&limit=
exports.list = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const { status, client, from, to, q } = req.query;
  const filter = { owner: req.ownerId, isDeleted: false };

  if (status && Object.values(S).includes(status)) filter.status = status;
  if (client && mongoose.isValidObjectId(client)) filter.client = client;
  if (from || to) {
    filter.issueDate = {};
    if (from) filter.issueDate.$gte = new Date(from);
    if (to) filter.issueDate.$lte = new Date(to);
  }
  if (q) {
    const rx = new RegExp(escapeRegex(String(q).trim()), 'i');
    filter.$or = [{ invoiceNumber: rx }, { 'buyer.name': rx }]; // buyer snapshot: no $lookup needed
  }

  const [invoices, total] = await Promise.all([
    Invoice.find(filter).sort('-issueDate -createdAt').skip(skip).limit(limit),
    Invoice.countDocuments(filter),
  ]);
  sendPaginated(res, invoices, { total, page, limit });
});

// GET /api/invoices/:id
exports.getOne = asyncHandler(async (req, res) => sendSuccess(res, await findOwned(req)));

// POST /api/invoices
exports.create = asyncHandler(async (req, res) => {
  const data = await buildInvoiceData(req, req.body);

  // The financial year comes from the ISSUE date: an invoice dated 10 Feb 2027 belongs to 2026-27.
  const financialYear = getFinancialYear(new Date(data.issueDate));
  const seq = await nextSequence(req.ownerId, financialYear);

  const invoice = await Invoice.create({
    ...data,
    owner: req.ownerId,
    financialYear,
    invoiceNumber: formatInvoiceNumber(financialYear, seq),
    status: S.DRAFT,
  });
  sendSuccess(res, invoice, 'Invoice created', 201);
});

// PUT /api/invoices/:id  (Draft only)
exports.update = asyncHandler(async (req, res) => {
  const invoice = await findOwned(req);
  if (invoice.status !== S.DRAFT) throw new ApiError(400, 'Only draft invoices can be edited');

  // The number and financial year stay as they were; everything else is rebuilt.
  invoice.set(await buildInvoiceData(req, req.body));
  await invoice.save();
  sendSuccess(res, invoice, 'Invoice updated');
});

// POST /api/invoices/:id/send   Draft -> Sent (locks the invoice from editing)
exports.send = asyncHandler(async (req, res) => {
  const invoice = await findOwned(req);
  if (invoice.status !== S.DRAFT) throw new ApiError(400, 'Only draft invoices can be marked as sent');
  invoice.status = S.SENT;
  invoice.sentAt = new Date();
  await invoice.save();
  sendSuccess(res, invoice, 'Invoice marked as sent');
});

// POST /api/invoices/:id/cancel
exports.cancel = asyncHandler(async (req, res) => {
  const invoice = await findOwned(req);
  if (invoice.status === S.CANCELLED) throw new ApiError(400, 'Invoice is already cancelled');
  if (invoice.amountPaid > 0) throw new ApiError(400, 'An invoice with payments cannot be cancelled');
  invoice.status = S.CANCELLED;
  invoice.cancelledAt = new Date();
  await invoice.save();
  sendSuccess(res, invoice, 'Invoice cancelled');
});

// DELETE /api/invoices/:id  (Draft only, soft delete)
// A sent invoice is a record that was shared with a customer, so it is cancelled, never deleted.
exports.remove = asyncHandler(async (req, res) => {
  const invoice = await findOwned(req);
  if (invoice.status !== S.DRAFT) throw new ApiError(400, 'Only draft invoices can be deleted. Cancel it instead.');
  invoice.isDeleted = true;
  invoice.deletedAt = new Date();
  await invoice.save();
  sendSuccess(res, null, 'Draft deleted');
});

// GET /api/invoices/:id/pdf
exports.pdf = asyncHandler(async (req, res) => {
  const invoice = await findOwned(req);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${invoice.invoiceNumber}.pdf"`);
  streamInvoicePdf(invoice, res);
});