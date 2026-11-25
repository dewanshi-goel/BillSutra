const mongoose = require('mongoose');
const Invoice = require('../models/Invoice');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const { round2 } = require('../utils/gst');
const { INVOICE_STATUS: S } = require('../utils/constants');

// Draft and Cancelled invoices were never real sales, so they are left out of money figures.
const BILLED = [S.SENT, S.PARTIAL, S.PAID, S.OVERDUE];
const UNPAID = [S.SENT, S.PARTIAL, S.OVERDUE];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// GET /api/dashboard  (owner and accountant)
exports.stats = asyncHandler(async (req, res) => {
  // Aggregation pipelines do NOT auto-cast strings to ObjectId like find() does, so we cast ourselves.
  const owner = new mongoose.Types.ObjectId(req.ownerId);
  const base = { owner, isDeleted: false };

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const now = new Date();
  const windowStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1)); // first day, 5 months ago

  // Six independent queries run in parallel.
  const [totals, overdueCount, monthly, statusDist, topClients, recent] = await Promise.all([
    // 1) Headline numbers: $match filters, $group with $sum adds everything into one row.
    Invoice.aggregate([
      { $match: { ...base, status: { $in: BILLED } } },
      { $group: { _id: null, revenue: { $sum: '$grandTotal' }, collected: { $sum: '$amountPaid' } } },
    ]),
    // 2) "Overdue" = unpaid and past due date. Computed from the date so it is right even before the cron runs.
    Invoice.countDocuments({ ...base, status: { $in: UNPAID }, dueDate: { $lt: today } }),
    // 3) Monthly revenue for the bar chart: $group by year + month, then $sort by time.
    Invoice.aggregate([
      { $match: { ...base, status: { $in: BILLED }, issueDate: { $gte: windowStart } } },
      { $group: { _id: { y: { $year: '$issueDate' }, m: { $month: '$issueDate' } }, total: { $sum: '$grandTotal' } } },
      { $sort: { '_id.y': 1, '_id.m': 1 } },
    ]),
    // 4) How many invoices in each status, for the pie chart.
    Invoice.aggregate([{ $match: base }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    // 5) Top 5 clients: $group per client, $sort, $limit, then $lookup (a join) to fetch the client's name.
    Invoice.aggregate([
      { $match: { ...base, status: { $in: BILLED } } },
      { $group: { _id: '$client', total: { $sum: '$grandTotal' }, invoices: { $sum: 1 } } },
      { $sort: { total: -1 } },
      { $limit: 5 },
      { $lookup: { from: 'clients', localField: '_id', foreignField: '_id', as: 'client' } },
      { $unwind: '$client' },
      { $project: { _id: 0, clientId: '$_id', name: '$client.name', total: 1, invoices: 1 } },
    ]),
    // 6) Latest five invoices.
    Invoice.find(base).sort('-createdAt').limit(5).select('invoiceNumber buyer.name grandTotal amountPaid status issueDate'),
  ]);

  // MongoDB returns only months that have data. Fill the gaps with 0 so the chart always shows 6 bars.
  const monthlyRevenue = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const hit = monthly.find((x) => x._id.y === d.getUTCFullYear() && x._id.m === d.getUTCMonth() + 1);
    monthlyRevenue.push({ month: `${MONTHS[d.getUTCMonth()]} ${String(d.getUTCFullYear()).slice(2)}`, total: round2(hit ? hit.total : 0) });
  }

  const revenue = round2(totals[0]?.revenue || 0);
  const collected = round2(totals[0]?.collected || 0);

  sendSuccess(res, {
    revenue,
    collected,
    outstanding: round2(revenue - collected),
    overdueCount,
    monthlyRevenue,
    statusDistribution: statusDist.map((s) => ({ status: s._id, count: s.count })),
    topClients: topClients.map((c) => ({ ...c, total: round2(c.total) })),
    recentInvoices: recent,
  });
});