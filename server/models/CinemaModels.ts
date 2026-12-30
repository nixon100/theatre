import mongoose, { Schema } from 'mongoose';

const TheatreSchema = new Schema(
  {
    theatreId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    hallName: { type: String, required: true },
    totalSeats: { type: Number, required: true },
    rows: { type: Number, required: true },
  },
  { timestamps: true }
);

const ShowtimeSchema = new Schema(
  {
    showtimeId: { type: String, required: true, unique: true, index: true },
    movieId: { type: String, required: true },
    theatreId: { type: String, required: true },
    hallName: { type: String, required: true },
    startTime: { type: String, required: true },
    dateLabel: { type: String, required: true },
    format: { type: String, required: true },
    audio: { type: String, required: true },
  },
  { timestamps: true }
);

// MongoDB TTL index automatically purges expired temporary seat holds
const SeatLockSchema = new Schema(
  {
    showtimeId: { type: String, required: true, index: true },
    seatId: { type: String, required: true },
    sessionId: { type: String, required: true, index: true },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { timestamps: true }
);
SeatLockSchema.index({ showtimeId: 1, seatId: 1 }, { unique: true });

const BookingSchema = new Schema(
  {
    reference: { type: String, required: true, unique: true, index: true },
    showtimeId: { type: String, required: true, index: true },
    movieId: { type: String, required: true },
    seatIds: { type: [String], required: true },
    customerName: { type: String, required: true },
    customerEmail: { type: String, required: true },
    sessionId: { type: String, required: true },
    subtotal: { type: Number, required: true },
    serviceFee: { type: Number, required: true },
    tax: { type: Number, required: true },
    total: { type: Number, required: true },
    status: { type: String, enum: ['confirmed', 'cancelled'], default: 'confirmed' },
  },
  { timestamps: true }
);

export const TheatreModel =
  mongoose.models.Theatre || mongoose.model('Theatre', TheatreSchema);

export const ShowtimeModel =
  mongoose.models.Showtime || mongoose.model('Showtime', ShowtimeSchema);

export const SeatLockModel =
  mongoose.models.SeatLock || mongoose.model('SeatLock', SeatLockSchema);

export const BookingModel =
  mongoose.models.Booking || mongoose.model('Booking', BookingSchema);
