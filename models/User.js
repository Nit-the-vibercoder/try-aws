/**
 * models/User.js — User model
 * Direct MySQL queries using the shared connection pool
 */
'use strict';

const { pool } = require('../config/db');
const bcrypt = require('bcryptjs');

const SALT_ROUNDS = 12;

const User = {
    /**
     * Create a new user with hashed password
     */
    async create({ name, email, password }) {
        const password_hash = await bcrypt.hash(password, SALT_ROUNDS);
        const [result] = await pool.execute(
            'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)',
            [name.trim(), email.toLowerCase().trim(), password_hash]
        );
        return { id: result.insertId, name, email };
    },

    /**
     * Find a user by email
     */
    async findByEmail(email) {
        const [rows] = await pool.execute(
            'SELECT id, name, email, password_hash, created_at FROM users WHERE email = ?',
            [email.toLowerCase().trim()]
        );
        return rows[0] || null;
    },

    /**
     * Find a user by ID (exclude password hash)
     */
    async findById(id) {
        const [rows] = await pool.execute(
            'SELECT id, name, email, created_at FROM users WHERE id = ?',
            [id]
        );
        return rows[0] || null;
    },

    /**
     * Check if an email is already registered
     */
    async emailExists(email) {
        const [rows] = await pool.execute(
            'SELECT id FROM users WHERE email = ?',
            [email.toLowerCase().trim()]
        );
        return rows.length > 0;
    },

    /**
     * Verify a plain-text password against the stored hash
     */
    async verifyPassword(plainText, hash) {
        return bcrypt.compare(plainText, hash);
    },
};

module.exports = User;
