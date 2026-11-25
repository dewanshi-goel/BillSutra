const router = require('express').Router();
const { protect, authorize } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const { runOverdueJob } = require('../services/cronService');
const { ROLES } = require('../utils/constants');

// Runs the same job as the daily cron, but only for the logged-in owner's invoices.
router.post('/overdue', protect, authorize(ROLES.OWNER), asyncHandler(async (req, res) => {
  sendSuccess(res, await runOverdueJob(req.ownerId), 'Overdue check completed');
}));

module.exports = router;