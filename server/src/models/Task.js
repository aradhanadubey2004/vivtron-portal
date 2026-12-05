import mongoose from 'mongoose';

const taskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    assigned_to: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    assigned_employee_id: {
      type: String,
      default: null,
    },
    station_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ChargingStation',
      default: null,
    },
    station_code: {
      type: String,
      default: null,
    },
    priority: {
      type: String,
      enum: ['High', 'Medium', 'Low', 'Critical'],
      default: 'Medium',
      required: true,
    },
    status: {
      type: String,
      enum: ['Pending', 'In Progress', 'Completed'],
      default: 'Pending',
      required: true,
    },
    due_date: {
      type: String,
    },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    collection: 'tasks',
  }
);

export const Task = mongoose.model('Task', taskSchema);
export default Task;
