/**
 * config/db.js — MySQL connection pool
 * Uses environment variables for all credentials
 */
'use strict';

const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = mysql.createPool({
    host: process.env.MYSQL_HOST || 'localhost',
    port: parseInt(process.env.MYSQL_PORT || '3306'),
    user: process.env.MYSQL_USER || 'jpgpng_user',
    password: process.env.MYSQL_PASSWORD || 'jpgpng_password',
    database: process.env.MYSQL_DATABASE || 'jpgpng_db',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10000,
});

/**
 * Test the database connection and initialize schema if needed
 */
async function testConnection() {
    let conn;
    try {
        conn = await pool.getConnection();
        console.log('✅ MySQL connected successfully');
        conn.release();
        return true;
    } catch (err) {
        console.error('❌ MySQL connection failed:', err.message);
        return false;
    }
}

module.exports = { pool, testConnection };
