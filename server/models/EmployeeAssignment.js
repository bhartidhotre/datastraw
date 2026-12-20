
const mongoose = require("mongoose");

const employeeAssignmentSchema = new mongoose.Schema(
    {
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
            default: "primary"
        },

        status: {
            type: String,
            enum: ["active", "inactive"],
            default: "active"
        }
    },
    { timestamps: true }
);

// One employee can have only one assignment
// for a particular brand process.
employeeAssignmentSchema.index(
    {
        employeeId: 1,
        brandProcessId: 1
    },
    { unique: true }
);

module.exports = mongoose.model(
    "EmployeeAssignment",
    employeeAssignmentSchema
);
