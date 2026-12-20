
const mongoose = require("mongoose");

const rosterGapSchema = new mongoose.Schema(
  {
    date: {
      type: String,
      required: true
    },
    month: {
      type: String,
      required: true
    },
    brandId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Brand",
      required: true
    },
    brandProcessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "BrandProcess",
      required: true
    },
    requiredStaff: {
      type: Number,
      default: null
    },
    assignedStaff: {
      type: Number,
      default: 0
    },
    missingStaff: {
      type: Number,
      default: null
    },
    reason: {
      type: String,
      required: true
    }
  },
  { timestamps: true }
);

rosterGapSchema.index(
  { date: 1, brandProcessId: 1 },
  { unique: true }
);

module.exports = mongoose.model("RosterGap", rosterGapSchema);
