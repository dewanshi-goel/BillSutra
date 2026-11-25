const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

// Same rules as server/utils/gst.js. The server recalculates on save, so this is just a preview.
export const calculateInvoice = (items, sellerState, clientState) => {
  const isInterState = sellerState !== clientState;
  let subtotal = 0, discountTotal = 0, taxableTotal = 0, cgst = 0, sgst = 0, igst = 0;

  const lineItems = items.map((it) => {
    const amount = round2(it.quantity * it.rate);
    const discountAmount = round2((amount * it.discountPercent) / 100);
    const taxableValue = round2(amount - discountAmount);
    const taxAmount = round2((taxableValue * it.gstRate) / 100);
    subtotal += amount; discountTotal += discountAmount; taxableTotal += taxableValue;
    if (isInterState) igst += taxAmount;
    else { const half = round2(taxAmount / 2); cgst += half; sgst += round2(taxAmount - half); }
    return { ...it, taxableValue, taxAmount, lineTotal: round2(taxableValue + taxAmount) };
  });

  const t = { subtotal: round2(subtotal), discountTotal: round2(discountTotal), taxableTotal: round2(taxableTotal), cgst: round2(cgst), sgst: round2(sgst), igst: round2(igst) };
  return { isInterState, lineItems, ...t, grandTotal: round2(t.taxableTotal + t.cgst + t.sgst + t.igst) };
};