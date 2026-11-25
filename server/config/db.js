const mongoose = require('mongoose');

// Connects once at startup. If the DB is down there is no point running the API, so we exit.
module.exports = async function connectDB() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('MongoDB connected');
  } catch (err) {
    console.error('MongoDB connection failed:', err.message);
    process.exit(1);
  }
};