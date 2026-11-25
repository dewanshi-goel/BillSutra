const router = require('express').Router();
const { body, param } = require('express-validator');
const c = require('../controllers/invoiceController');
const validate = require('../middleware/validate');
const { protect, authorize } = require('../middleware/auth');
const { GST_RATES, ROLES } = require('../utils/constants');

const idRule = [param('id').isMongoId().withMessage('Invalid invoice id'), validate];

const invoiceRules = [
  body('clientId').isMongoId().withMessage('Select a client'),
  body('issueDate').isISO8601().withMessage('Valid issue date required').toDate(),
  body('dueDate').isISO8601().withMessage('Valid due date required')
    .custom((v, { req }) => new Date(v) >= new Date(req.body.issueDate)).withMessage('Due date cannot be before issue date')
    .toDate(),
  body('notes').optional().trim(),
  body('lineItems').isArray({ min: 1 }).withMessage('Add at least one line item'),
  body('lineItems.*.name').trim().notEmpty().withMessage('Every line needs a name'),
  body('lineItems.*.hsnSac').optional({ values: 'falsy' }).trim(),
  body('lineItems.*.quantity').isFloat({ gt: 0 }).withMessage('Quantity must be greater than 0').toFloat(),
  body('lineItems.*.rate').isFloat({ min: 0 }).withMessage('Rate must be 0 or more').toFloat(),
  body('lineItems.*.discountPercent').optional({ values: 'falsy' }).isFloat({ min: 0, max: 100 }).withMessage('Discount must be 0 to 100').toFloat(),
  body('lineItems.*.gstRate').isIn(GST_RATES).withMessage('GST rate must be 0, 5, 12, 18 or 28').toFloat(),
  validate,
];

router.use(protect);

// Owner and accountant can read.
router.get('/', c.list);
router.get('/:id', idRule, c.getOne);
router.get('/:id/pdf', idRule, c.pdf); // owner and accountant may download

// Only the owner can change anything.
router.post('/', authorize(ROLES.OWNER), invoiceRules, c.create);
router.put('/:id', authorize(ROLES.OWNER), param('id').isMongoId(), invoiceRules, c.update);
router.post('/:id/send', authorize(ROLES.OWNER), idRule, c.send);
router.post('/:id/cancel', authorize(ROLES.OWNER), idRule, c.cancel);
router.delete('/:id', authorize(ROLES.OWNER), idRule, c.remove);

module.exports = router;