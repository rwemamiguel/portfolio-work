import mongoose from 'mongoose';
import { cleanJson } from './plugins.js';

export const APPOINTMENT_STATUSES = ['scheduled', 'rescheduled', 'cancelled', 'rejected', 'completed'];

// Mirrors Cal.com bookings via verified webhooks. Completely separate from contact messages.
const appointmentSchema = new mongoose.Schema(
  {
    calBookingUid: { type: String, required: true, unique: true, trim: true },
    calEventTypeId: { type: String, default: '' },
    calBookingUrl: { type: String, default: '' },
    eventTitle: { type: String, default: 'Appointment' },
    attendeeName: { type: String, default: '' },
    attendeeEmail: { type: String, default: '', lowercase: true, trim: true },
    attendeeTimezone: { type: String, default: '' },
    organizerName: { type: String, default: '' },
    organizerEmail: { type: String, default: '' },
    organizerTimezone: { type: String, default: '' },
    startTime: { type: Date, required: true },
    endTime: { type: Date, required: true },
    timezone: { type: String, default: '' }, // attendee timezone (display fallback: organizer timezone)
    meetingUrl: { type: String, default: '' },
    location: { type: String, default: '' },
    additionalInfo: { type: String, default: '' },
    status: { type: String, enum: APPOINTMENT_STATUSES, default: 'scheduled' },
    cancellationReason: { type: String, default: '' },
    rescheduleUid: { type: String, default: '' }, // previous booking uid when this was rescheduled
    rescheduledToUid: { type: String, default: '' }, // new booking uid when this record was superseded
    rawEventType: { type: String, default: '' },
    webhookCreatedAt: { type: Date },
    lastSyncedAt: { type: Date, default: Date.now },
    internalNote: { type: String, default: '', maxlength: 2000 },
    rawPayload: { type: mongoose.Schema.Types.Mixed },
  },
  { timestamps: true }
);
cleanJson(appointmentSchema);

appointmentSchema.index({ startTime: 1 });
appointmentSchema.index({ status: 1, startTime: 1 });
appointmentSchema.index({ createdAt: -1 });
appointmentSchema.index({ attendeeEmail: 1 });
appointmentSchema.index({ rescheduleUid: 1 });

export default mongoose.model('Appointment', appointmentSchema);
