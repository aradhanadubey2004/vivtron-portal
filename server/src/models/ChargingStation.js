import mongoose from 'mongoose';

const chargingStationSchema = new mongoose.Schema(
  {
    station_code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    location: {
      type: String,
      required: true,
      trim: true,
    },
    city: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      required: true,
      trim: true,
    },
    power_output: {
      type: String,
      required: true,
      trim: true,
    },
    connectors: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ['Online', 'In Use', 'Maintenance', 'Offline'],
      default: 'Online',
      required: true,
    },
    total_sessions: {
      type: Number,
      default: 0,
      min: 0,
    },
    energy_dispensed_kwh: {
      type: Number,
      default: 0,
      min: 0,
    },
    uptime_pct: {
      type: Number,
      default: 99.8,
      min: 0,
      max: 100,
    },
    coordinates: {
      lat: { type: Number },
      lng: { type: Number },
    },
    last_inspected: {
      type: String,
    },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    collection: 'charging_stations',
  }
);

export const ChargingStation = mongoose.model('ChargingStation', chargingStationSchema);
export default ChargingStation;
