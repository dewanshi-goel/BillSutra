const router = require('express').Router();
const { body } = require('express-validator');
const c = require('../controllers/paymentController');
const validate = require('../middleware/validate');
const { protect, authorize } = require('../middleware/auth');
const { ROLES } = require('../utils/constants');

router.use(protect);
router.get('/', c.list);
router.post('/', authorize(ROLES.OWNER), [
  body('invoiceId').isMongoId().withMessage('Invalid invoice'),
  body('amount').isFloat({ gt: 0 }).withMessage('Amount must be greater than 0').toFloat(),
  body('date').isISO8601().withMessage('Valid payment date required')
    .custom((v) => new Date(v) <= new Date()).withMessage('Payment date cannot be in the future').toDate(),
  body('mode').isIn(['UPI', 'Cash', 'Bank', 'Cheque']).withMessage('Choose a payment mode'),
  body('reference').optional().trim(),
  validate,
], c.create);

module.exports = router;