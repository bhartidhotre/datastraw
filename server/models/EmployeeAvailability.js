
const mongoose = require("mongoose");

const employeeAvailabilitySchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
      unique: true
    },
    weeklyOffDays: {
      type: [Number],
      default: [],
      validate: {
        validator: days =>
          days.every(day =>
            Number.isInteger(day) && day >= 0 && day <= 6
          ),
        message: "Weekly off days must be between 0 and 6."
      }
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model(
  "EmployeeAvailability",
  employeeAvailabilitySchema
);
