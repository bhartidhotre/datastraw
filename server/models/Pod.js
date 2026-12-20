
const mongoose = require("mongoose");

const podSchema = new mongoose.Schema(
  {
    podName: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },

    podCode: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },

    podLead: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      default: null
    },

    description: {
      type: String,
      trim: true,
      default: ""
    },

    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active"
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("Pod", podSchema);
