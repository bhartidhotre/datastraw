
const mongoose = require("mongoose");

const rosterEntrySchema = new mongoose.Schema(
  {
    date: {
      type: String,
      required: true
    },
    month: {
      type: String,
      required: true
    },
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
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
    assignmentType: {
      type: String,
      enum: ["primary", "backup"],
      required: true
    },
    source: {
      type: String,
      enum: ["generated", "manual"],
      default: "generated"
    },
    conflictStatus: {
      type: String,
      enum: ["clear", "conflict"],
      default: "clear"
    },
    conflictReason: {
      type: String,
      default: ""
    },
    revalidatedAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

// An employee cannot be allocated to two processes on the same date.
rosterEntrySchema.index(
  { date: 1, employeeId: 1 },
  { unique: true }
);

module.exports = mongoose.model("RosterEntry", rosterEntrySchema);
