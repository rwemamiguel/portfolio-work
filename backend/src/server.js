import 'dotenv/config'; // must be the first import so process.env is filled before anything else runs
import http from 'http';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

import app from './app.js';
import { connectDb } from './config/db.js';
import { configureCloudinary } from './config/cloudinary.js';
import { validateEnv } from './config/env.js';
import Admin from './models/Admin.js';
import { initSockets } from './sockets/index.js';
import { allowedOrigins } from './lib/origins.js';
import { processDueDeliveries } from './lib/mailer.js';
import logger from './lib/logger.js';

let retryTimer = null;

// First start on an empty database: create your admin login from ADMIN_PASSWORD.
async function ensureAdmin() {
  const count = await Admin.countDocuments();
  if (count > 0) return;
  if (!process.env.ADMIN_PASSWORD) {
    logger.warn('No admin account exists yet. Set ADMIN_PASSWORD once and restart, or run: npm run create-admin -- <password>');
    return;
  }
  if (String(process.env.ADMIN_PASSWORD).length < 10) {
    throw new Error('ADMIN_PASSWORD must be at least 10 characters long.');
  }
  const hash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12);
  await Admin.create({ passwordHash: hash });
  logger.info('Admin account created from ADMIN_PASSWORD. Remove that variable from the environment now.');
}

function startRetryWorker() {
  if (retryTimer) clearInterval(retryTimer);
  let running = false;
  retryTimer = setInterval(async function () {
    if (running) return;
    running = true;
    try {
      await processDueDeliveries();
    } catch (err) {
      logger.error('Email retry worker failed', { error: err && err.message });
    } finally {
      running = false;
    }
  }, 60 * 1000);
  if (retryTimer.unref) retryTimer.unref();
}

async function start() {
  validateEnv({ logger });
  await connectDb();
  configureCloudinary();
  await ensureAdmin();

  const server = http.createServer(app);
  const io = initSockets(server, app, allowedOrigins()); // live visitors, chat, notifications
  startRetryWorker();

  const port = process.env.PORT || 4000;
  server.listen(port, '0.0.0.0', function () {
    logger.info('Portfolio API listening', { port: Number(port), env: process.env.NODE_ENV || 'development' });
  });

  async function shutdown(signal) {
    logger.info('Shutting down', { signal });
    if (retryTimer) clearInterval(retryTimer);
    io.close();
    server.close(async function () {
      await mongoose.disconnect().catch(function () {});
      process.exit(0);
    });
    setTimeout(function () { process.exit(1); }, 10000).unref();
  }
  process.on('SIGTERM', function () { shutdown('SIGTERM'); });
  process.on('SIGINT', function () { shutdown('SIGINT'); });
}

start().catch(function (err) {
  logger.error('Failed to start', { error: err.message });
  process.exit(1);
});
