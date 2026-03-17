/**
 * controllers/authController.js — Signup, Login, Verify
 */
'use strict';

const jwt = require('jsonwebtoken');
const { validationResult } = require('express-validator');
const User = require('../models/User');
require('dotenv').config();

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES = process.env.JWT_EXPIRES_IN || '7d';

/** Generate a signed JWT token */
function generateToken(user) {
    return jwt.sign(
        { id: user.id, email: user.email, name: user.name },
        JWT_SECRET,
        { expiresIn: JWT_EXPIRES }
    );
}

/** Safe user object (no hash) to return in responses */
function safeUser(user) {
    return { id: user.id, name: user.name, email: user.email };
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /signup
// ─────────────────────────────────────────────────────────────────────────────
async function signup(req, res) {
    // Validate input
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            success: false,
            message: errors.array()[0].msg,
            errors: errors.array(),
        });
    }

    const { name, email, password } = req.body;

    try {
        // Check duplicate email
        const exists = await User.emailExists(email);
        if (exists) {
            return res.status(409).json({ success: false, message: 'Email already registered' });
        }

        // Create user (password hashed inside model)
        const user = await User.create({ name, email, password });
        const token = generateToken(user);

        return res.status(201).json({
            success: true,
            message: 'Account created successfully',
            token,
            user: safeUser(user),
        });
    } catch (err) {
        console.error('Signup error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error' });
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// POST /login
// ─────────────────────────────────────────────────────────────────────────────
async function login(req, res) {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            success: false,
            message: errors.array()[0].msg,
        });
    }

    const { email, password } = req.body;

    try {
        const user = await User.findByEmail(email);
        if (!user) {
            return res.status(401).json({ success: false, message: 'Invalid email or password' });
        }

        const valid = await User.verifyPassword(password, user.password_hash);
        if (!valid) {
            return res.status(401).json({ success: false, message: 'Invalid email or password' });
        }

        const token = generateToken(user);

        return res.status(200).json({
            success: true,
            message: 'Login successful',
            token,
            user: safeUser(user),
        });
    } catch (err) {
        console.error('Login error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error' });
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// GET /verify-token  (protected — requires Bearer token)
// ─────────────────────────────────────────────────────────────────────────────
async function verifyToken(req, res) {
    try {
        // req.user is set by the authenticateToken middleware
        const user = await User.findById(req.user.id);
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }
        return res.status(200).json({ success: true, user: safeUser(user) });
    } catch (err) {
        console.error('Verify token error:', err);
        return res.status(500).json({ success: false, message: 'Internal server error' });
    }
}

module.exports = { signup, login, verifyToken };
