
const mongoose = require("mongoose");
const Brand = require("../models/Brand");
const BrandProcess = require("../models/BrandProcess");
const EmployeeAssignment = require("../models/EmployeeAssignment");
const RosterEntry = require("../models/RosterEntry");
const RosterGap = require("../models/RosterGap");

const validateProcessData = (data) => {
    const { processName, processCode, operatingDays, minimumStaffingByDay } = data;

    if (!processName || !processCode) {
        return "Process name and code are required.";
    }

    if (
        !Array.isArray(operatingDays) ||
        operatingDays.some(day =>
            !Number.isInteger(day) || day < 0 || day > 6
        )
    ) {
        return "Select valid operating days.";
    }

    if (!Array.isArray(minimumStaffingByDay)) {
        return "Minimum staffing configuration is required.";
    }

    const configuredDays = new Set();

    for (const item of minimumStaffingByDay) {
        if (
            !Number.isInteger(item.dayOfWeek) ||
            item.dayOfWeek < 0 ||
            item.dayOfWeek > 6 ||
            !Number.isInteger(item.minimumStaff) ||
            item.minimumStaff < 0 ||
            configuredDays.has(item.dayOfWeek)
        ) {
            return "Staffing values must be valid, non-negative integers with no duplicate days.";
        }

        configuredDays.add(item.dayOfWeek);
    }

    return null;
};

const getProcesses = async (req, res) => {
    try {
        const { brandId } = req.params;

        if (!mongoose.isValidObjectId(brandId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid brand ID."
            });
        }

        const processes = await BrandProcess.find({ brandId });

        res.status(200).json({
            success: true,
            processes
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

const createProcess = async (req, res) => {
    try {
        const { brandId } = req.params;

        if (!mongoose.isValidObjectId(brandId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid brand ID."
            });
        }

        const brand = await Brand.findById(brandId);

        if (!brand) {
            return res.status(404).json({
                success: false,
                message: "Brand not found."
            });
        }

        const validationError = validateProcessData(req.body);

        if (validationError) {
            return res.status(400).json({
                success: false,
                message: validationError
            });
        }

        const process = await BrandProcess.create({
            ...req.body,
            brandId
        });

        res.status(201).json({
            success: true,
            message: "Process created successfully.",
            process
        });
    } catch (error) {
        res.status(error.code === 11000 ? 409 : 500).json({
            success: false,
            message: error.code === 11000
                ? "This process code already exists for this brand."
                : error.message
        });
    }
};

const updateProcess = async (req, res) => {
    try {
        const { brandId, processId } = req.params;

        if (
            !mongoose.isValidObjectId(brandId) ||
            !mongoose.isValidObjectId(processId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid brand or process ID."
            });
        }

        const existingProcess = await BrandProcess.findOne({
            _id: processId,
            brandId
        });

        if (!existingProcess) {
            return res.status(404).json({
                success: false,
                message: "Process not found for this brand."
            });
        }

        const updatedData = {
            ...existingProcess.toObject(),
            ...req.body
        };

        const validationError = validateProcessData(updatedData);

        if (validationError) {
            return res.status(400).json({
                success: false,
                message: validationError
            });
        }

        const process = await BrandProcess.findOneAndUpdate(
            { _id: processId, brandId },
            {
                $set: {
                    processName: req.body.processName,
                    processCode: req.body.processCode,
                    operatingDays: req.body.operatingDays,
                    minimumStaffingByDay: req.body.minimumStaffingByDay,
                    holidayPolicy: req.body.holidayPolicy,
                    status: req.body.status
                }
            },
            { new: true, runValidators: true }
        );

        res.status(200).json({
            success: true,
            message: "Process updated successfully.",
            process
        });
    } catch (error) {
        res.status(error.code === 11000 ? 409 : 500).json({
            success: false,
            message: error.code === 11000
                ? "This process code already exists for this brand."
                : error.message
        });
    }
};

const deleteProcess = async (req, res) => {
    try {
        const { brandId, processId } = req.params;

        if (
            !mongoose.isValidObjectId(brandId) ||
            !mongoose.isValidObjectId(processId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid brand or process ID."
            });
        }

        const [assignmentCount, rosterEntryCount, rosterGapCount] =
            await Promise.all([
                EmployeeAssignment.countDocuments({
                    brandProcessId: processId
                }),
                RosterEntry.countDocuments({ brandProcessId: processId }),
                RosterGap.countDocuments({ brandProcessId: processId })
            ]);

        if (assignmentCount || rosterEntryCount || rosterGapCount) {
            return res.status(409).json({
                success: false,
                message: "Process has assignments or roster history. Deactivate it instead of deleting it."
            });
        }

        const process = await BrandProcess.findOneAndDelete({
            _id: processId,
            brandId
        });

        if (!process) {
            return res.status(404).json({
                success: false,
                message: "Process not found."
            });
        }

        res.status(200).json({
            success: true,
            message: "Process deleted successfully."
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

module.exports = {
    getProcesses,
    createProcess,
    updateProcess,
    deleteProcess
};
