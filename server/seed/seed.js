require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const Client = require('../models/Client');
const Item = require('../models/Item');
const Invoice = require('../models/Invoice');
const Payment = require('../models/Payment');
const Counter = require('../models/Counter');
const { calculateInvoice, getFinancialYear, round2 } = require('../utils/gst');
const { nextSequence, formatInvoiceNumber } = require('../utils/invoiceNumber');
const { ROLES, INVOICE_STATUS: S } = require('../utils/constants');

const OWNER_EMAIL = 'demo.owner@example.com';
const ACCOUNTANT_EMAIL = 'demo.accountant@example.com';
const PASSWORD = 'Demo@1234';
const MODES = ['UPI', 'Bank', 'Cash', 'Cheque'];

// Dates are stored at UTC midnight, exactly like dates coming from the invoice form.
const utc = (daysAgo) => { const d = new Date(); d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() - daysAgo); return d; };
const addDays = (d, n) => { const x = new Date(d); x.setUTCDate(x.getUTCDate() + n); return x; };

const clientsData = [
  { name: 'Sharma Cafe', email: 'cafe@example.com', phone: '9876500001', state: 'Madhya Pradesh', address: 'Arera Colony, Bhopal' },
  { name: 'Bhopal Coaching Institute', email: 'institute@example.com', phone: '9876500002', state: 'Madhya Pradesh', gstin: '23AABCB1234C1Z5', address: 'MP Nagar, Bhopal' },
  { name: 'Pune Tech Startup', email: 'hello@punestartup.example.com', phone: '9876500003', state: 'Maharashtra', gstin: '27AAACP1234D1Z9', address: 'Hinjewadi, Pune' },
  { name: 'Bengaluru Retail Co', email: 'accounts@blrretail.example.com', phone: '9876500004', state: 'Karnataka', gstin: '29AABCR5678E1Z2', address: 'Indiranagar, Bengaluru' },
  { name: 'Delhi Events', email: 'info@delhievents.example.com', phone: '9876500005', state: 'Delhi', gstin: '07AAAFD1234F1Z3', address: 'Connaught Place, New Delhi' },
  { name: 'Indore Traders', email: 'traders@example.com', phone: '9876500006', state: 'Madhya Pradesh', address: 'Palasia, Indore' },
];

const itemsData = [
  { name: 'Logo design', description: 'Logo with 3 concepts', hsnSac: '998391', price: 8000, gstRate: 18 },
  { name: 'Website design', description: '5-page responsive website', hsnSac: '998314', price: 25000, gstRate: 18 },
  { name: 'Social media pack', description: '12 posts per month', hsnSac: '998361', price: 6000, gstRate: 18 },
  { name: 'Hosting & maintenance', description: 'Monthly hosting and support', hsnSac: '998315', price: 3000, gstRate: 18 },
  { name: 'Printed brochures', description: 'Per brochure, goods', hsnSac: '4911', price: 40, gstRate: 5 },
];

// c = client index, days = how many days ago it was issued, lines = [item index, quantity, discount %],
// due = days to pay (default 15), pay = fractions of the total paid in instalments.
const specs = [
  { c: 0, days: 150, lines: [[0, 1, 0]], status: S.PAID, pay: [1] },
  { c: 2, days: 148, lines: [[1, 1, 10]], status: S.PAID, pay: [0.5, 0.5] },
  { c: 1, days: 120, lines: [[1, 1, 0]], status: S.PAID, pay: [1] },
  { c: 3, days: 118, lines: [[2, 3, 0], [0, 1, 0]], status: S.PAID, pay: [1] },
  { c: 4, days: 90, lines: [[1, 1, 5]], status: S.PAID, pay: [1] },
  { c: 5, days: 88, lines: [[3, 2, 0]], status: S.PAID, pay: [1] },
  { c: 2, days: 60, due: 75, lines: [[3, 1, 0], [4, 100, 0]], status: S.PARTIAL, pay: [0.5] },
  { c: 0, days: 58, lines: [[2, 2, 0]], status: S.PAID, pay: [1] },
  { c: 3, days: 40, lines: [[1, 1, 0]], status: S.OVERDUE, pay: [0.4] },
  { c: 1, days: 38, lines: [[0, 1, 0], [3, 1, 0]], status: S.SENT }, // past due but still "Sent": the cron will flip it
  { c: 4, days: 10, due: 30, lines: [[2, 2, 0]], status: S.SENT },
  { c: 2, days: 6, due: 30, lines: [[1, 1, 0], [3, 1, 0]], status: S.SENT },
  { c: 0, days: 2, lines: [[0, 1, 0]], status: S.DRAFT },
];

async function seed() {
  await mongoose.connect(process.env.MONGO_URI);

  // Re-runnable: removes only the DEMO owner's data. Your real account is never touched.
  const existing = await User.findOne({ email: OWNER_EMAIL });
  if (existing) {
    const o = existing._id;
    await Promise.all([
      Client.deleteMany({ owner: o }), Item.deleteMany({ owner: o }), Invoice.deleteMany({ owner: o }),
      Payment.deleteMany({ owner: o }), Counter.deleteMany({ owner: o }), User.deleteMany({ ownerId: o }),
    ]);
    await existing.deleteOne();
  }

  const passwordHash = await User.hashPassword(PASSWORD);
  const owner = await User.create({
    name: 'Riya Sharma', email: OWNER_EMAIL, passwordHash, role: ROLES.OWNER,
    business: { name: 'Pixel Studio', gstin: '23ABCDE1234F1Z5', address: '12, MP Nagar, Bhopal, Madhya Pradesh 462011', state: 'Madhya Pradesh' },
  });
  await User.create({ name: 'Amit Verma (CA)', email: ACCOUNTANT_EMAIL, passwordHash, role: ROLES.ACCOUNTANT, ownerId: owner._id });

  const clients = await Client.insertMany(clientsData.map((c) => ({ ...c, owner: owner._id })));
  const items = await Item.insertMany(itemsData.map((i) => ({ ...i, owner: owner._id })));
  const seller = { name: owner.business.name, email: owner.email, gstin: owner.business.gstin, address: owner.business.address, state: owner.business.state };

  // Oldest first, so invoice numbers increase with time.
  for (const [idx, sp] of specs.entries()) {
    const client = clients[sp.c];
    const issueDate = utc(sp.days);
    const dueDate = addDays(issueDate, sp.due || 15);

    const lineInput = sp.lines.map(([i, qty, disc]) => ({
      name: items[i].name, description: items[i].description, hsnSac: items[i].hsnSac,
      quantity: qty, rate: items[i].price, discountPercent: disc, gstRate: items[i].gstRate,
    }));
    const calc = calculateInvoice(lineInput, owner.business.state, client.state); // same GST engine as the real app

    const financialYear = getFinancialYear(issueDate);
    const seq = await nextSequence(owner._id, financialYear);

    // Build the payment instalments. For a fully paid invoice the last instalment is the exact remainder.
    let paid = 0;
    const pays = (sp.pay || []).map((fraction, k, arr) => {
      const amount = sp.status === S.PAID && k === arr.length - 1 ? round2(calc.grandTotal - paid) : round2(calc.grandTotal * fraction);
      paid = round2(paid + amount);
      const date = addDays(issueDate, 7 * (k + 1));
      return { amount, date: date > utc(0) ? utc(0) : date, mode: MODES[(k + idx) % MODES.length], reference: k === 0 ? `REF${1000 + idx}` : '' };
    });

    const invoice = await Invoice.create({
      ...calc, owner: owner._id, client: client._id, financialYear,
      invoiceNumber: formatInvoiceNumber(financialYear, seq),
      issueDate, dueDate, status: sp.status, amountPaid: paid, seller,
      buyer: { name: client.name, email: client.email, phone: client.phone, gstin: client.gstin, address: client.address, state: client.state },
      notes: 'Payment via UPI or bank transfer. Thank you for your business!',
    });
    if (pays.length) await Payment.insertMany(pays.map((p) => ({ ...p, invoice: invoice._id, owner: owner._id })));
  }

  console.log('\nDemo data created.');
  console.log(`  Owner:      ${OWNER_EMAIL} / ${PASSWORD}`);
  console.log(`  Accountant: ${ACCOUNTANT_EMAIL} / ${PASSWORD}\n`);
  await mongoose.disconnect();
}

seed().catch((err) => { console.error('Seed failed:', err); process.exit(1); });