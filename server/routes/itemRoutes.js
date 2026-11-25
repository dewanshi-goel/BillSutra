const router = require('express').Router();
const { body, param } = require('express-validator');
const c = require('../controllers/itemController');
const validate = require('../middleware/validate');
const { protect, authorize } = require('../middleware/auth');
const { GST_RATES, ROLES } = require('../utils/constants');

const idRule = param('id').isMongoId().withMessage('Invalid item id');

const itemRules = [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('description').optional().trim(),
  body('hsnSac').trim().matches(/^\d{4,8}$/).withMessage('HSN/SAC must be 4 to 8 digits'),
  body('price').isFloat({ min: 0 }).withMessage('Price must be 0 or more').toFloat(),
  body('gstRate').isIn(GST_RATES).withMessage('GST rate must be 0, 5, 12, 18 or 28').toFloat(),
  validate,
];

router.use(protect);
router.get('/', c.list);
router.get('/:id', idRule, validate, c.getOne);
router.post('/', authorize(ROLES.OWNER), itemRules, c.create);
router.put('/:id', authorize(ROLES.OWNER), idRule, itemRules, c.update);
router.delete('/:id', authorize(ROLES.OWNER), idRule, validate, c.remove);

module.exports = router;