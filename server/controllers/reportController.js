const mongoose = require('mongoose');
const Invoice = require('../models/Invoice');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const { round2 } = require('../utils/gst');
const { INVOICE_STATUS: S } = require('../utils/constants');

// Only invoices that were actually issued count for GST. Drafts and cancelled ones are excluded.
const REPORTABLE = [S.SENT, S.PARTIAL, S.PAID, S.OVERDUE];

// One function serves both the JSON endpoint and the CSV export, so the numbers can never differ.
const buildReport = async (ownerId, from, to) => {
  const match = { owner: new mongoose.Types.ObjectId(ownerId), isDeleted: false, status: { $in: REPORTABLE } };
  if (from || to) {
    match.issueDate = {};
    if (from) match.issueDate.$gte = new Date(from);
    if (to) match.issueDate.$lte = new Date(to);
  }

  // Month-wise GST summary: group by (year, month) and add up the tax columns stored on each invoice.
  const raw = await Invoice.aggregate([
    { $match: match },
    {
      $group: {
        _id: { y: { $year: '$issueDate' }, m: { $month: '$issueDate' } },
        invoices: { $sum: 1 },
        taxableValue: { $sum: '$taxableTotal' },
        cgst: { $sum: '$cgst' }, sgst: { $sum: '$sgst' }, igst: { $sum: '$igst' },
      },
    },
    { $sort: { '_id.y': 1, '_id.m': 1 } },
  ]);

  const rows = raw.map((r) => {
    const cgst = round2(r.cgst), sgst = round2(r.sgst), igst = round2(r.igst);
    return {
      month: `${r._id.y}-${String(r._id.m).padStart(2, '0')}`,
      invoices: r.invoices, taxableValue: round2(r.taxableValue),
      cgst, sgst, igst, totalTax: round2(cgst + sgst + igst),
    };
  });

  const totals = rows.reduce(
    (t, r) => ({
      invoices: t.invoices + r.invoices, taxableValue: round2(t.taxableValue + r.taxableValue),
      cgst: round2(t.cgst + r.cgst), sgst: round2(t.sgst + r.sgst), igst: round2(t.igst + r.igst), totalTax: round2(t.totalTax + r.totalTax),
    }),
    { invoices: 0, taxableValue: 0, cgst: 0, sgst: 0, igst: 0, totalTax: 0 }
  );
  return { rows, totals };
};

// GET /api/reports/gst?from=YYYY-MM-DD&to=YYYY-MM-DD
exports.gst = asyncHandler(async (req, res) => {
  sendSuccess(res, await buildReport(req.ownerId, req.query.from, req.query.to));
});

// GET /api/reports/gst/csv
exports.gstCsv = asyncHandler(async (req, res) => {
  const { rows, totals } = await buildReport(req.ownerId, req.query.from, req.query.to);
  const line = (r, label) => [label, r.invoices, r.taxableValue, r.cgst, r.sgst, r.igst, r.totalTax].join(',');
  const csv = [
    'Month,Invoices,Taxable Value,CGST,SGST,IGST,Total Tax',
    ...rows.map((r) => line(r, r.month)),
    line(totals, 'TOTAL'),
  ].join('\n');

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="gst-report.csv"');
  res.send(csv);
});