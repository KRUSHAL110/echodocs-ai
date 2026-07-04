require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const session = require('express-session');
const passport = require('passport');
const path = require('path');

const authRoutes = require('./server/routes/auth');
const documentRoutes = require('./server/routes/documents');
const audioRoutes = require('./server/routes/audio');
const chatRoutes = require('./server/routes/chat');
const errorHandler = require('./server/middleware/errorHandler');

require('./server/middleware/passport')(passport);

const app = express();

// Security
app.use(helmet({ contentSecurityPolicy: false }));
app.use(compression());

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { error: 'Too many requests, please try again later.' }
});
app.use('/api', limiter);

// CORS
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5000',
  credentials: true
}));

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Logging
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// Session
app.use(session({
  secret: process.env.SESSION_SECRET || 'echodocs_secret',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: process.env.NODE_ENV === 'production', maxAge: 24 * 60 * 60 * 1000 }
}));

// Passport
app.use(passport.initialize());
app.use(passport.session());

// Static files
app.use('/uploads', express.static(path.join(__dirname, 'server/uploads')));
app.use('/audio', express.static(path.join(__dirname, 'server/audio')));
app.use(express.static(path.join(__dirname, 'client')));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/audio', audioRoutes);
app.use('/api/chat', chatRoutes);

// Serve client pages
app.get('/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, 'client/pages/dashboard.html'));
});
app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, 'client/pages/auth.html'));
});
app.get('/register', (req, res) => {
  res.sendFile(path.join(__dirname, 'client/pages/auth.html'));
});
app.get('/profile', (req, res) => {
  res.sendFile(path.join(__dirname, 'client/pages/profile.html'));
});
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'client/index.html'));
});

// Error handler
app.use(errorHandler);

// MongoDB connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/echodocs')
  .then(() => console.log('✅ MongoDB connected'))
  .catch(err => console.error('❌ MongoDB error:', err));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 EchoDocs AI running on http://localhost:${PORT}`);
});

module.exports = app;
