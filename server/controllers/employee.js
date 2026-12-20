
const Employee = require("../models/Employee");
const Pod = require("../models/Pod");
const EmployeeAssignment = require("../models/EmployeeAssignment");
const EmployeeAvailability = require("../models/EmployeeAvailability");
const EmployeeTimeOff = require("../models/EmployeeTimeOff");
const RosterEntry = require("../models/RosterEntry");

// Create a new employee
const createEmployee = async (req, res) => {
    try {
        const { employeeCode, name, email, podId } = req.body;

        const employee = await Employee.create({
            employeeCode,
            name,
            email,
            podId
        });

        res.status(201).json({
            success: true,
            message: "Employee created successfully",
            data: employee
        });

    } catch (error) {
        console.error("Create employee error:", error);
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "Employee code or email already exists"
            });
        }

        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }

        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

// Get all employees
const getEmployees = async (req, res) => {
    try {
        const employees = await Employee.find();

        res.status(200).json({
            success: true,
            count: employees.length,
            data: employees
        });

    } catch (error) {
        console.error("Get employees error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch employees"
        });
    }
};

const updateEmployee = async (req, res) => {
    try {
        const { id } = req.params;

        const employee = await Employee.findByIdAndUpdate(
            id,
            req.body,
            {
                new: true,
                runValidators: true
            }
        );

        if (!employee) {
            return res.status(404).json({
                success: false,
                message: "Employee not found"
            });
        }

        res.status(200).json({
            success: true,
            message: "Employee updated successfully",
            data: employee
        });

    } catch (error) {
        console.error("Update employee error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to update employee"
        });
    }
};


const deleteEmployee = async (req, res) => {
    try {
        const { id } = req.params;

        const [
            assignmentCount,
            availabilityCount,
            timeOffCount,
            rosterEntryCount,
            podLeadCount
        ] = await Promise.all([
            EmployeeAssignment.countDocuments({ employeeId: id }),
            EmployeeAvailability.countDocuments({ employeeId: id }),
            EmployeeTimeOff.countDocuments({ employeeId: id }),
            RosterEntry.countDocuments({ employeeId: id }),
            Pod.countDocuments({ podLead: id })
        ]);

        if (
            assignmentCount ||
            availabilityCount ||
            timeOffCount ||
            rosterEntryCount ||
            podLeadCount
        ) {
            return res.status(409).json({
                success: false,
                message: "Employee has related records. Deactivate the employee instead of deleting it."
            });
        }

        const employee = await Employee.findByIdAndDelete(id);

        if (!employee) {
            return res.status(404).json({
                success: false,
                message: "Employee not found"
            });
        }

        res.status(200).json({
            success: true,
            message: "Employee deleted successfully",
            data: employee
        });

    } catch (error) {
        console.error("Delete employee error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to delete employee"
        });
    }
};


module.exports = {
    createEmployee,
    getEmployees,
    updateEmployee,
    deleteEmployee
};
