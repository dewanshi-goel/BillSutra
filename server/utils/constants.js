exports.ROLES = { OWNER: 'owner', ACCOUNTANT: 'accountant' };

// GST logic compares seller state with client state, so we keep one canonical list.
exports.STATES = [
  'Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chhattisgarh','Goa','Gujarat',
  'Haryana','Himachal Pradesh','Jharkhand','Karnataka','Kerala','Madhya Pradesh',
  'Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland','Odisha','Punjab','Rajasthan',
  'Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh','Uttarakhand','West Bengal',
  'Andaman and Nicobar Islands','Chandigarh','Dadra and Nagar Haveli and Daman and Diu',
  'Delhi','Jammu and Kashmir','Ladakh','Lakshadweep','Puducherry',
];

// 15-char GSTIN: 2-digit state code + 10-char PAN + entity no. + 'Z' + checksum
exports.GSTIN_REGEX = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
exports.GST_RATES = [0, 5, 12, 18, 28]; // allowed GST slabs in India (percent)

exports.INVOICE_STATUS = {
  DRAFT: 'Draft', SENT: 'Sent', PARTIAL: 'Partially Paid',
  PAID: 'Paid', OVERDUE: 'Overdue', CANCELLED: 'Cancelled',
};