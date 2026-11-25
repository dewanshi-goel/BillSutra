const router = require('express').Router();
const { query } = require('express-validator');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const c = require('../controllers/reportController');

const dates = [
  query('from').optional({ values: 'falsy' }).isISO8601().withMessage('Invalid from date'),
  query('to').optional({ values: 'falsy' }).isISO8601().withMessage('Invalid to date'),
  validate,
];

router.use(protect);
router.get('/gst', dates, c.gst);
router.get('/gst/csv', dates, c.gstCsv);
module.exports = router;