/**
 * server.js — Express Authentication Server
 * Entry point for the JPG→PNG backend running on EC2
 *
 * Startup sequence:
 *   1. Load environment variables
 *   2. Ensure MySQL Docker container is running
 *   3. Test MySQL connection
 *   4. Start Express server
 */
'use strict';

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { ensureMySQLRunning } = require('./config/docker');
const { testConnection } = require('./config/db');
const authRoutes = require('./routes/auth');

const app = express();
const PORT = process.env.PORT || 3001;

// ── Security middleware ───────────────────────────────────────────────────────
app.use(helmet());

// CORS
const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:3000')
    .split(',')
    .map(o => o.trim());

app.use(cors({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
        return callback(new Error(`CORS policy does not allow origin: ${origin}`));
    },
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
}));

// Body parser (limit to 1mb)
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Rate limiters
const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many requests, please try again later.' },
});
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10, // stricter for auth endpoints
    message: { success: false, message: 'Too many auth attempts. Please try again in 15 minutes.' },
});

app.use(globalLimiter);

// ── Routes ────────────────────────────────────────────────────────────────────
app.use('/signup', authLimiter);
app.use('/login', authLimiter);
app.use('/', authRoutes);

// Health check
app.get('/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({ success: false, message: 'Route not found' });
});

// Global error handler
app.use((err, req, res, next) => {
    console.error('Unhandled error:', err);
    if (err.message.startsWith('CORS')) {
        return res.status(403).json({ success: false, message: err.message });
    }
    res.status(500).json({ success: false, message: 'Internal server error' });
});

// ── Startup ───────────────────────────────────────────────────────────────────
(async () => {
    try {
        console.log('🚀 Starting JPG→PNG Backend Auth Server...');

        // Step 1: Ensure MySQL Docker container is up
        await ensureMySQLRunning();

        // Step 2: Wait a moment then test DB connection
        await new Promise(r => setTimeout(r, 1500));
        const dbOk = await testConnection();
        if (!dbOk) {
            console.error('❌ Cannot connect to MySQL. Exiting.');
            process.exit(1);
        }

        // Step 3: Start server
        app.listen(PORT, '0.0.0.0', () => {
            console.log(`✅ Server listening on port ${PORT}`);
            console.log(`   Environment: ${process.env.NODE_ENV || 'development'}`);
            console.log(`   Health:      http://localhost:${PORT}/health`);
        });
    } catch (err) {
        console.error('Fatal startup error:', err.message);
        process.exit(1);
    }
})();
