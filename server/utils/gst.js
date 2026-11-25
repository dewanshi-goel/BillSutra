// Money maths lives in ONE place. The server is the source of truth:
// the browser shows a live preview, but these numbers are what get saved.

// JS floats give 0.1 + 0.2 = 0.30000000000000004, so every money value is rounded to 2 decimals.
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

// Indian financial year runs 1 April to 31 March. Date -> "2026-27".
// getUTC* is used because dates are stored as UTC midnight.
exports.getFinancialYear = (date) => {
  const y = date.getUTCFullYear();
  const startYear = date.getUTCMonth() >= 3 ? y : y - 1; // month 3 = April
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, '0')}`;
};

/**
 * GST rule:
 *  - seller state == client state  -> intra-state: tax split equally into CGST + SGST
 *  - otherwise                      -> inter-state: the whole tax is IGST
 */
exports.calculateInvoice = (items, sellerState, clientState) => {
  const isInterState = sellerState !== clientState;
  let subtotal = 0, discountTotal = 0, taxableTotal = 0, cgst = 0, sgst = 0, igst = 0;

  const lineItems = items.map((it) => {
    const amount = round2(it.quantity * it.rate);                 // before discount
    const discountAmount = round2((amount * it.discountPercent) / 100);
    const taxableValue = round2(amount - discountAmount);         // GST is charged on this
    const taxAmount = round2((taxableValue * it.gstRate) / 100);

    subtotal += amount;
    discountTotal += discountAmount;
    taxableTotal += taxableValue;

    if (isInterState) {
      igst += taxAmount;
    } else {
      const half = round2(taxAmount / 2);
      cgst += half;
      sgst += round2(taxAmount - half); // remainder goes to SGST so the two always add up to the tax
    }
    return { ...it, amount, discountAmount, taxableValue, taxAmount, lineTotal: round2(taxableValue + taxAmount) };
  });

  const totals = {
    subtotal: round2(subtotal), discountTotal: round2(discountTotal), taxableTotal: round2(taxableTotal),
    cgst: round2(cgst), sgst: round2(sgst), igst: round2(igst),
  };
  totals.grandTotal = round2(totals.taxableTotal + totals.cgst + totals.sgst + totals.igst);
  return { isInterState, lineItems, ...totals };
};

exports.round2 = round2;