import crypto from 'crypto';
import { getIo } from './realtime.js';
import Notification from '../models/Notification.js';
import logger from './logger.js';

// Persists a dashboard notification and pushes it to connected admin tabs in real time.
// Types: contact_message, chat_message, appointment_created, appointment_rescheduled,
// appointment_cancelled, email_failed, email_bounced, security, system
export async function createNotification({ type, title, body = '', section = 'overview', data = {}, dedupeKey }) {
  try {
    if (dedupeKey) {
      const existing = await Notification.findOne({ dedupeKey });
      if (existing) return existing;
    }
    const notification = await Notification.create({ type, title, body, section, data, dedupeKey });
    const io = getIo();
    if (io) io.to('admins').emit('notification:new', notification.toJSON());
    return notification;
  } catch (err) {
    if (err && err.code === 11000) {
      return Notification.findOne({ dedupeKey });
    }
    logger.error('Failed to create notification', { error: err.message, type });
    return null;
  }
}

export async function markNotificationsRead() {
  await Notification.updateMany({ read: false }, { $set: { read: true, readAt: new Date() } });
}

export function notifySecurity(title, body, data = {}) {
  return createNotification({ type: 'security', title, body, section: 'security', data });
}

export default { createNotification, markNotificationsRead, notifySecurity };
