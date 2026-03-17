/**
 * config/docker.js — Auto-start MySQL Docker container if not running
 *
 * Before the backend starts, this module checks if the MySQL container
 * is running and starts it using docker-compose if not.
 */
'use strict';

const { execSync, exec } = require('child_process');
const path = require('path');
require('dotenv').config();

const CONTAINER_NAME = process.env.MYSQL_CONTAINER_NAME || 'jpgpng-mysql';
// Path to docker-compose.yml relative to this file → ../../database/
const COMPOSE_FILE = path.resolve(__dirname, '../../database/docker-compose.yml');

/**
 * Check if Docker is installed
 */
function isDockerInstalled() {
    try {
        execSync('docker --version', { stdio: 'pipe' });
        return true;
    } catch {
        return false;
    }
}

/**
 * Check if the MySQL container is currently running
 */
function isContainerRunning() {
    try {
        const output = execSync(
            `docker ps --filter "name=${CONTAINER_NAME}" --format "{{.Names}}"`,
            { stdio: 'pipe' }
        ).toString().trim();
        return output.includes(CONTAINER_NAME);
    } catch {
        return false;
    }
}

/**
 * Check if the MySQL container exists (stopped)
 */
function containerExists() {
    try {
        const output = execSync(
            `docker ps -a --filter "name=${CONTAINER_NAME}" --format "{{.Names}}"`,
            { stdio: 'pipe' }
        ).toString().trim();
        return output.includes(CONTAINER_NAME);
    } catch {
        return false;
    }
}

/**
 * Start the MySQL container using docker-compose
 * Returns a promise that resolves when the container is healthy
 */
function startMySQL() {
    return new Promise((resolve, reject) => {
        console.log('🐳 Starting MySQL Docker container...');
        exec(
            `docker-compose -f "${COMPOSE_FILE}" up -d`,
            (error, stdout, stderr) => {
                if (error) {
                    console.error('❌ docker-compose failed:', stderr || error.message);
                    return reject(error);
                }
                console.log('🐳 docker-compose output:', stdout.trim() || 'started');
                // Wait for MySQL to be ready
                waitForMySQL(resolve, reject);
            }
        );
    });
}

/**
 * Poll until MySQL is accepting connections (max 30s)
 */
function waitForMySQL(resolve, reject, attempts = 0) {
    const MAX = 15;
    if (attempts >= MAX) {
        return reject(new Error('MySQL did not become ready in time'));
    }
    setTimeout(() => {
        try {
            execSync(
                `docker exec ${CONTAINER_NAME} mysqladmin ping -h localhost --silent`,
                { stdio: 'pipe' }
            );
            console.log('✅ MySQL container is ready');
            resolve();
        } catch {
            console.log(`⏳ Waiting for MySQL... (${attempts + 1}/${MAX})`);
            waitForMySQL(resolve, reject, attempts + 1);
        }
    }, 2000);
}

/**
 * Main entry point: ensure MySQL is running
 */
async function ensureMySQLRunning() {
    if (!isDockerInstalled()) {
        console.warn('⚠️  Docker not found — assuming MySQL is already running externally');
        return;
    }

    if (isContainerRunning()) {
        console.log('✅ MySQL container already running');
        return;
    }

    if (containerExists()) {
        console.log('🔄 MySQL container exists but is stopped — recreating via docker-compose...');
        // Remove the old container first so docker-compose can recreate it with correct port mapping
        try { execSync(`docker rm -f ${CONTAINER_NAME}`, { stdio: 'pipe' }); } catch (_) { }
        await startMySQL();
        return;
    }

    // Container doesn't exist — create via docker-compose
    await startMySQL();
}

module.exports = { ensureMySQLRunning };
