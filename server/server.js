require('dotenv').config();
const app = require('./app');
const connectDB = require('./config/db');
const { startCron } = require('./services/cronService');

const PORT = process.env.PORT || 5000;
connectDB().then(() => {
  app.listen(PORT, () => console.log(`Server on port ${PORT}`));
  if (process.env.ENABLE_CRON !== 'false') startCron(); // set ENABLE_CRON=false to switch the scheduler off
});