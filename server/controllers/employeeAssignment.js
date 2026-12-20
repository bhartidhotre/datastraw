
const mongoose = require("mongoose");

const Employee = require("../models/Employee");
const Brand = require("../models/Brand");
const BrandProcess = require("../models/BrandProcess");
const EmployeeAssignment = require("../models/EmployeeAssignment");
const RosterEntry = require("../models/RosterEntry");

// Validate employee, brand and process before assigning.
const validateAssignment = async (employeeId, brandId, brandProcessId) => {
    if (
        !mongoose.isValidObjectId(employeeId) ||
        !mongoose.isValidObjectId(brandId) ||
        !mongoose.isValidObjectId(brandProcessId)
    ) {
        return "Invalid employee, brand or process ID.";
    }

    const [employee, brand, process] = await Promise.all([
        Employee.findById(employeeId),
        Brand.findById(brandId),
        BrandProcess.findById(brandProcessId)
    ]);

    if (!employee || employee.status !== "active") {
        return "Employee not found or inactive.";
    }

    if (!brand || brand.status !== "active") {
        return "Brand not found or inactive.";
    }

    if (!process || process.status !== "active") {
        return "Process not found or inactive.";
    }

    if (process.brandId.toString() !== brandId.toString()) {
        return "The selected process does not belong to this brand.";
    }

    return null;
};

// GET all assignments
const getAssignments = async (req, res) => {
    try {
        const assignments = await EmployeeAssignment.find()
            .populate("employeeId", "name employeeCode email status")
            .populate("brandId", "brandName brandCode status")
            .populate(
                "brandProcessId",
                "processName processCode status operatingDays"
            )
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            assignments
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// CREATE assignment
const createAssignment = async (req, res) => {
    try {
        const {
            employeeId,
            brandId,
            brandProcessId,
            assignmentType
        } = req.body;

        if (!employeeId || !brandId || !brandProcessId) {
            return res.status(400).json({
                success: false,
                message: "Employee, brand and process are required."
            });
        }

        if (
            assignmentType &&
            !["primary", "backup"].includes(assignmentType)
        ) {
            return res.status(400).json({
                success: false,
                message: "Assignment type must be primary or backup."
            });
        }

        const validationError = await validateAssignment(
            employeeId,
            brandId,
            brandProcessId
        );

        if (validationError) {
            return res.status(400).json({
                success: false,
                message: validationError
            });
        }

        const assignment = await EmployeeAssignment.create({
            employeeId,
            brandId,
            brandProcessId,
            assignmentType: assignmentType || "primary"
        });

        const populatedAssignment = await EmployeeAssignment.findById(
            assignment._id
        )
            .populate("employeeId", "name employeeCode email")
            .populate("brandId", "brandName brandCode")
            .populate("brandProcessId", "processName processCode");

        res.status(201).json({
            success: true,
            message: "Employee assigned successfully.",
            assignment: populatedAssignment
        });
    } catch (error) {
        res.status(error.code === 11000 ? 409 : 500).json({
            success: false,
            message: error.code === 11000
                ? "This employee is already assigned to this process."
                : error.message
        });
    }
};

// UPDATE assignment
const updateAssignment = async (req, res) => {
    try {
        const assignment = await EmployeeAssignment.findById(req.params.id);

        if (!assignment) {
            return res.status(404).json({
                success: false,
                message: "Assignment not found."
            });
        }

        const employeeId = req.body.employeeId || assignment.employeeId;
        const brandId = req.body.brandId || assignment.brandId;
        const brandProcessId =
            req.body.brandProcessId || assignment.brandProcessId;

        const assignmentType =
            req.body.assignmentType || assignment.assignmentType;

        if (!["primary", "backup"].includes(assignmentType)) {
            return res.status(400).json({
                success: false,
                message: "Assignment type must be primary or backup."
            });
        }

        const validationError = await validateAssignment(
            employeeId,
            brandId,
            brandProcessId
        );

        if (validationError) {
            return res.status(400).json({
                success: false,
                message: validationError
            });
        }

        assignment.employeeId = employeeId;
        assignment.brandId = brandId;
        assignment.brandProcessId = brandProcessId;
        assignment.assignmentType = assignmentType;

        if (req.body.status !== undefined) {
            if (!["active", "inactive"].includes(req.body.status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid assignment status."
                });
            }

            assignment.status = req.body.status;
        }

        await assignment.save();

        const updatedAssignment = await EmployeeAssignment.findById(
            assignment._id
        )
            .populate("employeeId", "name employeeCode email")
            .populate("brandId", "brandName brandCode")
            .populate("brandProcessId", "processName processCode");

        res.status(200).json({
            success: true,
            message: "Assignment updated successfully.",
            assignment: updatedAssignment
        });
    } catch (error) {
        res.status(error.code === 11000 ? 409 : 500).json({
            success: false,
            message: error.code === 11000
                ? "This employee is already assigned to this process."
                : error.message
        });
    }
};

// DELETE assignment
const deleteAssignment = async (req, res) => {
    try {
        const assignment = await EmployeeAssignment.findById(req.params.id);

        if (!assignment) {
            return res.status(404).json({
                success: false,
                message: "Assignment not found."
            });
        }

        const rosterEntryCount = await RosterEntry.countDocuments({
            employeeId: assignment.employeeId,
            brandProcessId: assignment.brandProcessId
        });

        if (rosterEntryCount > 0) {
            return res.status(409).json({
                success: false,
                message: "Assignment has roster entries. Reassign or revalidate those entries before deleting it."
            });
        }

        const deletedAssignment = await EmployeeAssignment.findByIdAndDelete(
            req.params.id
        );

        if (!deletedAssignment) {
            return res.status(404).json({
                success: false,
                message: "Assignment not found."
            });
        }

        res.status(200).json({
            success: true,
            message: "Assignment deleted successfully."
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

module.exports = {
    getAssignments,
    createAssignment,
    updateAssignment,
    deleteAssignment
};
