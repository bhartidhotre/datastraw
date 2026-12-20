const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: [
        "coverage_gap",
        "conflict",
        "leave_approved",
        "leave_rejected",
        "availability_changed",
        "roster_generated",
        "roster_revalidated",
        "employee_added"
      ],
      required: true
    },
    title: {
      type: String,
      required: true,
      trim: true
    },
    message: {
      type: String,
      required: true,
      trim: true
    },
    eventKey: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    read: {
      type: Boolean,
      default: false
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Notification", notificationSchema);
