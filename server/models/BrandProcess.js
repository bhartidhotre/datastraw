
const mongoose = require("mongoose");

const brandProcessSchema = new mongoose.Schema(
    {
        brandId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Brand",
            required: true
        },
        processName: {
            type: String,
            required: true,
            trim: true
        },
        processCode: {
            type: String,
            required: true,
            uppercase: true,
            trim: true
        },
        operatingDays: {
            type: [Number],
            default: [1, 2, 3, 4, 5, 6]
        },
        minimumStaffingByDay: [
            {
                dayOfWeek: {
                    type: Number,
                    required: true,
                    min: 0,
                    max: 6
                },
                minimumStaff: {
                    type: Number,
                    required: true,
                    min: 0
                }
            }
        ],
        holidayPolicy: {
            type: String,
            enum: ["operate", "off"],
            default: "off"
        },
        status: {
            type: String,
            enum: ["active", "inactive"],
            default: "active"
        }
    },
    { timestamps: true }
);

brandProcessSchema.index(
    { brandId: 1, processCode: 1 },
    { unique: true }
);

module.exports = mongoose.model("BrandProcess", brandProcessSchema);
