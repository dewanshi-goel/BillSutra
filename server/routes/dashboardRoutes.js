const router = require('express').Router();
const { protect } = require('../middleware/auth');
const { stats } = require('../controllers/dashboardController');

router.get('/', protect, stats); // read-only, so both roles may call it
module.exports = router;