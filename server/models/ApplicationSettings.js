const mongoose = require("mongoose");

const applicationSettingsSchema = new mongoose.Schema(
  {
    companyName: {
      type: String,
      trim: true,
      default: "Datastraw"
    },
    defaultOperatingDays: {
      type: [Number],
      default: [1, 2, 3, 4, 5, 6]
    },
    defaultWeeklyOffDays: {
      type: [Number],
      default: [0]
    },
    defaultHolidayPolicy: {
      type: String,
      enum: ["operate", "off"],
      default: "off"
    },
    rosterGenerationPreference: {
      type: String,
      enum: ["balanced", "primary-first"],
      default: "balanced"
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model(
  "ApplicationSettings",
  applicationSettingsSchema
);
