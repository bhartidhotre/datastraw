
const mongoose = require("mongoose");

const employeeTimeOffSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required: true
    },
    type: {
      type: String,
      enum: ["leave", "compOff"],
      required: true
    },
    startDate: {
      type: String,
      required: true
    },
    endDate: {
      type: String,
      required: true
    },
    reason: {
      type: String,
      trim: true,
      default: ""
    },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending"
    }
  },
  { timestamps: true }
);

employeeTimeOffSchema.index({
  employeeId: 1,
  startDate: 1,
  endDate: 1
});

module.exports = mongoose.model(
  "EmployeeTimeOff",
  employeeTimeOffSchema
);
