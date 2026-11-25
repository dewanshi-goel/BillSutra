const router = require('express').Router();
const { body } = require('express-validator');
const c = require('../controllers/authController');
const validate = require('../middleware/validate');
const { protect, authorize } = require('../middleware/auth');
const { STATES, GSTIN_REGEX, ROLES } = require('../utils/constants');

const passwordRule = body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters');
const gstinRule = body('gstin').optional({ values: 'falsy' }).toUpperCase().matches(GSTIN_REGEX).withMessage('Invalid GSTIN format');
const stateRule = (optional) => {
  const r = body('state');
  return (optional ? r.optional() : r).isIn(STATES).withMessage('Select a valid state');
};

router.post('/register', [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('email').isEmail().withMessage('Valid email required').normalizeEmail(),
  passwordRule,
  body('businessName').trim().notEmpty().withMessage('Business name is required'),
  stateRule(false), // state is mandatory: it drives the CGST/SGST vs IGST decision
  gstinRule,
  validate,
], c.register);

router.post('/login', [
  body('email').isEmail().withMessage('Valid email required').normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required'),
  validate,
], c.login);

router.post('/logout', protect, c.logout);
router.get('/me', protect, c.getMe);

// Only owners may edit the business profile or manage accountants.
router.put('/profile', protect, authorize(ROLES.OWNER), [
  body('name').optional().trim().notEmpty().withMessage('Name cannot be empty'),
  body('businessName').optional().trim().notEmpty().withMessage('Business name cannot be empty'),
  stateRule(true),
  gstinRule,
  validate,
], c.updateProfile);

router.route('/accountants')
  .get(protect, authorize(ROLES.OWNER), c.listAccountants)
  .post(protect, authorize(ROLES.OWNER), [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('email').isEmail().withMessage('Valid email required').normalizeEmail(),
    passwordRule,
    validate,
  ], c.createAccountant);

module.exports = router;