const nodemailer = require('nodemailer');

let transporter; // created once, reused

// Your .env still has placeholder SMTP values. In that case we do a "dry run" and only
// print the email to the terminal, so the demo works without any email account.
const isConfigured = () => {
  const { SMTP_USER, SMTP_PASS } = process.env;
  return SMTP_USER && SMTP_PASS && !SMTP_USER.startsWith('your_') && !SMTP_PASS.startsWith('your_');
};

const getTransporter = () => {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT) || 587;
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST, port, secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transporter;
};

const inr = (n) => `Rs. ${Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
const fmt = (d) => new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });

// Returns 'sent' or 'logged'. Throws if the SMTP server rejects the mail.
exports.sendReminderEmail = async (invoice) => {
  const subject = `Payment reminder: invoice ${invoice.invoiceNumber} is overdue`;
  const text =
`Dear ${invoice.buyer.name},

This is a friendly reminder that invoice ${invoice.invoiceNumber} was due on ${fmt(invoice.dueDate)} and a balance of ${inr(invoice.balanceDue)} is still unpaid.

Invoice total: ${inr(invoice.grandTotal)}
Amount paid:   ${inr(invoice.amountPaid)}
Balance due:   ${inr(invoice.balanceDue)}

Please arrange the payment at your earliest convenience. If you have already paid, kindly ignore this message.

Regards,
${invoice.seller.name}`;

  if (!isConfigured()) {
    console.log(`[email dry-run] To: ${invoice.buyer.email} | ${subject}`);
    return 'logged';
  }
  await getTransporter().sendMail({ from: process.env.MAIL_FROM, to: invoice.buyer.email, subject, text });
  return 'sent';
};