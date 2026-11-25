const PDFDocument = require('pdfkit');
const { amountInWords } = require('../utils/numberToWords');

// pdfkit's built-in fonts have no rupee glyph, so amounts are printed as "Rs.".
const money = (n) => Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });

const STATUS_COLOR = {
  Draft: '#6b7280', Sent: '#1d4ed8', 'Partially Paid': '#b45309',
  Paid: '#15803d', Overdue: '#b91c1c', Cancelled: '#6b7280',
};

// Line-item table layout: [label, x, width, align]. The widths add up to the 515pt printable width.
const COLS = [
  ['#', 40, 20, 'left'], ['Description', 62, 150, 'left'], ['HSN/SAC', 214, 48, 'left'],
  ['Qty', 264, 36, 'right'], ['Rate', 302, 60, 'right'], ['Disc %', 364, 34, 'right'],
  ['Taxable', 400, 62, 'right'], ['GST', 464, 30, 'right'], ['Amount', 496, 59, 'right'],
];

function tableHeader(doc, y) {
  doc.rect(40, y, 515, 18).fill('#eef2ff');
  doc.fillColor('#1f2937').font('Helvetica-Bold').fontSize(8);
  COLS.forEach(([label, x, w, align]) => doc.text(label, x, y + 5, { width: w, align, lineBreak: false }));
  return y + 22;
}

// Writes the invoice PDF straight into the HTTP response (streamed, nothing saved on disk).
exports.streamInvoicePdf = (inv, res) => {
  const doc = new PDFDocument({ size: 'A4', margin: 40 });
  doc.pipe(res);
  const dark = '#1f2937', grey = '#6b7280';

  // ---- Header: seller on the left, invoice details on the right ----
  doc.fillColor(dark).font('Helvetica-Bold').fontSize(18).text(inv.seller?.name || 'Seller', 40, 40, { width: 300 });
  doc.font('Helvetica').fontSize(9).fillColor(grey);
  let y = doc.y + 2;
  [inv.seller?.address, inv.seller?.state, inv.seller?.gstin && `GSTIN: ${inv.seller.gstin}`].filter(Boolean).forEach((line) => {
    doc.text(line, 40, y, { width: 300 });
    y = doc.y + 1;
  });

  doc.fillColor('#4f46e5').font('Helvetica-Bold').fontSize(16).text('TAX INVOICE', 340, 40, { width: 215, align: 'right' });
  doc.fillColor(dark).font('Helvetica').fontSize(9);
  doc.text(`Invoice No: ${inv.invoiceNumber}`, 340, 64, { width: 215, align: 'right' });
  doc.text(`Issue date: ${fmtDate(inv.issueDate)}`, 340, 78, { width: 215, align: 'right' });
  doc.text(`Due date: ${fmtDate(inv.dueDate)}`, 340, 92, { width: 215, align: 'right' });

  // ---- Bill to + supply type + payment status ----
  const top = Math.max(y, 112) + 8;
  doc.moveTo(40, top).lineTo(555, top).strokeColor('#e5e7eb').stroke();
  let by = top + 10;
  doc.fillColor(grey).font('Helvetica-Bold').fontSize(8).text('BILL TO', 40, by);
  by += 12;
  doc.fillColor(dark).font('Helvetica-Bold').fontSize(11).text(inv.buyer?.name || '', 40, by, { width: 280 });
  by = doc.y + 1;
  doc.font('Helvetica').fontSize(9).fillColor(grey);
  [inv.buyer?.address, inv.buyer?.state, inv.buyer?.gstin && `GSTIN: ${inv.buyer.gstin}`, inv.buyer?.email].filter(Boolean).forEach((line) => {
    doc.text(line, 40, by, { width: 280 });
    by = doc.y + 1;
  });

  doc.fillColor(grey).font('Helvetica-Bold').fontSize(8).text('SUPPLY TYPE', 340, top + 10, { width: 215, align: 'right' });
  doc.fillColor(dark).font('Helvetica').fontSize(9)
    .text(inv.isInterState ? 'Inter-state (IGST)' : 'Intra-state (CGST + SGST)', 340, top + 22, { width: 215, align: 'right' });
  doc.fillColor(grey).font('Helvetica-Bold').fontSize(8).text('PAYMENT STATUS', 340, top + 42, { width: 215, align: 'right' });
  doc.fillColor(STATUS_COLOR[inv.status] || dark).font('Helvetica-Bold').fontSize(13)
    .text(inv.status.toUpperCase(), 340, top + 54, { width: 215, align: 'right' });

  // ---- Line-item table ----
  y = tableHeader(doc, Math.max(by, top + 78) + 12);
  doc.font('Helvetica').fontSize(8).fillColor(dark);
  inv.lineItems.forEach((l, i) => {
    const descHeight = doc.heightOfString(l.name, { width: 150 });
    const rowHeight = Math.max(18, descHeight + 8);
    if (y + rowHeight > 740) { doc.addPage(); y = tableHeader(doc, 40); doc.font('Helvetica').fontSize(8).fillColor(dark); }

    const cell = (text, idx) => {
      const [, x, w, align] = COLS[idx];
      doc.text(String(text), x, y + 4, { width: w, align, lineBreak: false });
    };
    cell(i + 1, 0);
    doc.text(l.name, COLS[1][1], y + 4, { width: 150 }); // description may wrap onto several lines
    cell(l.hsnSac || '-', 2);
    cell(l.quantity, 3);
    cell(money(l.rate), 4);
    cell(`${l.discountPercent}%`, 5);
    cell(money(l.taxableValue), 6);
    cell(`${l.gstRate}%`, 7);
    cell(money(l.lineTotal), 8);
    y += rowHeight;
    doc.moveTo(40, y).lineTo(555, y).strokeColor('#e5e7eb').stroke();
  });

  // ---- Tax breakup and totals ----
  y += 14;
  if (y > 620) { doc.addPage(); y = 40; }
  const startY = y;
  const rows = [
    ['Subtotal', inv.subtotal], ['Discount', -inv.discountTotal], ['Taxable value', inv.taxableTotal],
    ...(inv.isInterState ? [['IGST', inv.igst]] : [['CGST', inv.cgst], ['SGST', inv.sgst]]),
    ['Grand total', inv.grandTotal, true], ['Amount paid', inv.amountPaid], ['Balance due', inv.balanceDue, true],
  ];
  rows.forEach(([label, value, bold]) => {
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 10 : 9).fillColor(dark);
    doc.text(label, 340, y, { width: 110, lineBreak: false });
    doc.text(`Rs. ${money(value)}`, 450, y, { width: 105, align: 'right', lineBreak: false });
    y += bold ? 18 : 15;
  });

  // ---- Amount in words (left) and notes ----
  doc.fillColor(grey).font('Helvetica-Bold').fontSize(8).text('AMOUNT IN WORDS', 40, startY, { width: 270 });
  doc.fillColor(dark).font('Helvetica').fontSize(9).text(amountInWords(inv.grandTotal), 40, startY + 12, { width: 270 });
  if (inv.notes) {
    const ny = doc.y + 12;
    doc.fillColor(grey).font('Helvetica-Bold').fontSize(8).text('NOTES', 40, ny, { width: 270 });
    doc.fillColor(dark).font('Helvetica').fontSize(9).text(inv.notes, 40, ny + 12, { width: 270 });
  }

  doc.fillColor(grey).fontSize(8).text('This is a computer-generated invoice and does not require a signature.', 40, 780, { width: 515, align: 'center', lineBreak: false });
  doc.end();
};