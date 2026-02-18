const express = require('express');
const path = require('path');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const dotenv = require('dotenv');
const { validateEnv } = require('./config/env');

// Load env vars first (never commit .env; use .env.example as template)
dotenv.config();
validateEnv();

// Import routes
const authRoutes = require('./routes/authRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const enrollmentRoutes = require('./routes/enrollmentRoutes');
const userRoutes = require('./routes/userRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const subjectRoutes = require('./routes/subjectRoutes');
const scheduleRoutes = require('./routes/scheduleRoutes');
const aiRoutes = require('./routes/aiRoutes');
const learningMaterialRoutes = require('./routes/learningMaterialRoutes');
const gradeRoutes = require('./routes/gradeRoutes');

const app = express();

// Security headers (Helmet)
app.use(helmet({
  contentSecurityPolicy: false, // Disable if you use inline scripts; enable and tune for production
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}));

// CRITICAL FIX: Proper CORS configuration
app.use(cors({
  origin: function(origin, callback) {
    // Allow requests with no origin (mobile apps, Postman, etc.)
    if (!origin) return callback(null, true);
    
    // List of allowed origins
    const allowedOrigins = [
      'http://localhost:3000',
      'http://localhost:5173', // Vite default
      'http://localhost:5174',
      'http://127.0.0.1:3000',
      'http://127.0.0.1:5173',
      process.env.CLIENT_URL
    ].filter(Boolean); // Remove undefined values

    if (allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      console.warn('⚠️ CORS blocked origin:', origin);
      callback(null, true); // Allow anyway for development
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// NoSQL injection guard - sanitize body/query (must run after body parsing)
const { noSqlInjectionGuard } = require('./middleware/sanitize');
app.use(noSqlInjectionGuard);

// Request logging - never log Authorization or password fields
app.use((req, res, next) => {
  const safeBody = req.method !== 'GET' && req.body ? { ...req.body } : undefined;
  if (safeBody) {
    if (safeBody.password) safeBody.password = '[REDACTED]';
    if (safeBody.currentPassword) safeBody.currentPassword = '[REDACTED]';
    if (safeBody.newPassword) safeBody.newPassword = '[REDACTED]';
    if (safeBody.token) safeBody.token = '[REDACTED]';
  }
  const hasAuth = !!req.headers.authorization;
  console.log(`${req.method} ${req.path}`, { body: safeBody, query: req.query, auth: hasAuth ? 'present' : 'none' });
  next();
});

// Serve uploaded files (e.g. profile images)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true
})
.then(() => console.log('✅ MongoDB Connected'))
.catch(err => console.error('❌ MongoDB Connection Error:', err));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/enrollments', enrollmentRoutes);
app.use('/api/users', userRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/subjects', subjectRoutes);
app.use('/api/schedules', scheduleRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/materials', learningMaterialRoutes);
app.use('/api/grades', gradeRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'Bee Bright API is running',
    timestamp: new Date(),
    environment: process.env.NODE_ENV
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.path} not found`
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('❌ Error:', err.stack);
  res.status(500).json({
    success: false,
    message: 'Something went wrong!',
    error: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log('='.repeat(50));
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📱 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🔗 API URL: http://localhost:${PORT}/api`);
  console.log('='.repeat(50));
});

module.exports = app;