
const mongoose = require("mongoose");

const companyHolidaySchema = new mongoose.Schema(
  {
    holidayName: {
      type: String,
      required: true,
      trim: true
    },
    date: {
      type: String,
      required: true
    },
    description: {
      type: String,
      trim: true,
      default: ""
    }
  },
  { timestamps: true }
);

companyHolidaySchema.index({ date: 1 }, { unique: true });

module.exports = mongoose.model(
  "CompanyHoliday",
  companyHolidaySchema
);
