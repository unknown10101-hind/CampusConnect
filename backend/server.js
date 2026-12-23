require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const mongoose = require('mongoose');

const connectDB = require('./config/db');
const { configureCloudinary } = require('./config/cloudinary');
const { apiLimiter } = require('./middleware/rateLimitMiddleware');
const { verifyCsrf } = require('./middleware/csrfMiddleware');
const { notFoundHandler, errorHandler } = require('./middleware/errorMiddleware');
const ApiError = require('./utils/apiError');

const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const reportRoutes = require('./routes/reportRoutes');
const claimRoutes = require('./routes/claimRoutes');
const commentRoutes = require('./routes/commentRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const adminRoutes = require('./routes/adminRoutes');

function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(helmet());

  const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  app.use(
    cors({
      origin(origin, callback) {
        const normalizedOrigin = origin ? origin.replace(/\/+$/, '') : '';
        if (!origin || allowedOrigins.includes(normalizedOrigin)) {
          return callback(null, true);
        }
        console.warn(`[CORS] Rejected origin "${origin}". Allowed: ${allowedOrigins.join(', ')}`);
        return callback(new ApiError(403, `CORS policy: Origin ${origin} is not allowed.`));
      },
      credentials: true,
      allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use('/api', apiLimiter);
  app.use('/api', verifyCsrf);

  app.get('/api/health', (req, res) => {
    const dbState = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
    res.json({
      success: true,
      service: 'CampusConnect AI API',
      database: dbState,
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/claims', claimRoutes);
  app.use('/api/comments', commentRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/admin', adminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

async function startServer() {
  try {
    configureCloudinary();
    await connectDB();
    console.log('MongoDB connected successfully.');

    const app = createApp();
    const port = Number(process.env.PORT) || 5000;
    app.listen(port, () => {
      console.log(`CampusConnect API listening on port ${port}`);
    });
  } catch (err) {
    console.error('Failed to start CampusConnect API:', err.message);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = {
  createApp,
  startServer,
};
