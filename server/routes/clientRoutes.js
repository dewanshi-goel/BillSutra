const router = require('express').Router();
const { body, param } = require('express-validator');
const c = require('../controllers/clientController');
const validate = require('../middleware/validate');
const { protect, authorize } = require('../middleware/auth');
const { STATES, GSTIN_REGEX, ROLES } = require('../utils/constants');

const idRule = param('id').isMongoId().withMessage('Invalid client id');

const clientRules = [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('email').trim().isEmail().withMessage('Valid email is required'),
  body('phone').optional({ values: 'falsy' }).matches(/^[6-9]\d{9}$/).withMessage('Enter a valid 10-digit mobile number'),
  body('gstin').optional({ values: 'falsy' }).toUpperCase().matches(GSTIN_REGEX).withMessage('Invalid GSTIN format'),
  body('state').isIn(STATES).withMessage('Select a valid state'),
  body('address').optional().trim(),
  validate,
];

router.use(protect); // every client route needs a login

// Reading is allowed for owner AND accountant (accountants need client names on invoices).
router.get('/', c.list);
router.get('/:id', idRule, validate, c.getOne);

// Writing is owner-only.
router.post('/', authorize(ROLES.OWNER), clientRules, c.create);
router.put('/:id', authorize(ROLES.OWNER), idRule, clientRules, c.update);
router.delete('/:id', authorize(ROLES.OWNER), idRule, validate, c.remove);

module.exports = router;