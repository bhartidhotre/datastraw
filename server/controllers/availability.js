
const mongoose = require("mongoose");

const Employee = require("../models/Employee");
const EmployeeAvailability = require("../models/EmployeeAvailability");
const EmployeeTimeOff = require("../models/EmployeeTimeOff");
const CompanyHoliday = require("../models/CompanyHoliday");
const { revalidateAffectedRoster } = require("./roster");
const { createNotification } = require("./notifications");

// Validate YYYY-MM-DD and ensure it is a real calendar date.
const isValidDate = value => {
  if (typeof value !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value;
};

const validId = id => mongoose.Types.ObjectId.isValid(id);
const isValidMonth = month =>
  typeof month === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(month);

const getAvailability = async (req, res) => {
  try {
    const [
      employees,
      availabilities,
      timeOffs,
      holidays
    ] = await Promise.all([
      Employee.find().select("name employeeCode email status"),
      EmployeeAvailability.find().populate(
        "employeeId",
        "name employeeCode"
      ),
      EmployeeTimeOff.find()
        .populate("employeeId", "name employeeCode")
        .sort({ startDate: 1 }),
      CompanyHoliday.find().sort({ date: 1 })
    ]);

    res.status(200).json({
      success: true,
      employees,
      availabilities,
      timeOffs,
      holidays
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Create or update an employee's weekly offs.
const updateWeeklyOffs = async (req, res) => {
  try {
    const { employeeId } = req.params;
    const { weeklyOffDays, revalidationMonth } = req.body;

    if (!validId(employeeId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid employee ID."
      });
    }

    if (
      !Array.isArray(weeklyOffDays) ||
      !weeklyOffDays.every(
        day => Number.isInteger(day) && day >= 0 && day <= 6
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid weekly off days."
      });
    }

    if (!isValidMonth(revalidationMonth)) {
      return res.status(400).json({
        success: false,
        message: "Select a valid roster month to revalidate."
      });
    }

    const employee = await Employee.findById(employeeId);

    if (!employee || employee.status !== "active") {
      return res.status(404).json({
        success: false,
        message: "Active employee not found."
      });
    }

    const uniqueDays = [...new Set(weeklyOffDays)];

    const availability = await EmployeeAvailability.findOneAndUpdate(
      { employeeId },
      { $set: { weeklyOffDays: uniqueDays } },
      { new: true, upsert: true, runValidators: true }
    ).populate("employeeId", "name employeeCode");

    const revalidation = await revalidateAffectedRoster({
      employeeId,
      months: [revalidationMonth]
    });

    await createNotification({
      type: "availability_changed",
      title: "Employee availability changed",
      message: `${employee.name} weekly offs were updated.`,
      eventKey: `weekly-off:${employeeId}:${uniqueDays.join("-")}`
    });

    res.status(200).json({
      success: true,
      message: "Weekly offs updated successfully.",
      availability,
      revalidation: {
        affectedEntries: revalidation.affectedEntries,
        affectedGaps: revalidation.affectedGaps
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Create leave or comp-off.
const createTimeOff = async (req, res) => {
  try {
    const {
      employeeId,
      type,
      startDate,
      endDate,
      reason,
      status
    } = req.body;

    if (!validId(employeeId)) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid employee."
      });
    }

    if (!["leave", "compOff"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Invalid time-off type."
      });
    }

    if (!isValidDate(startDate) || !isValidDate(endDate)) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid dates in YYYY-MM-DD format."
      });
    }

    if (endDate < startDate) {
      return res.status(400).json({
        success: false,
        message: "End date cannot be before start date."
      });
    }

    if (type === "compOff" && startDate !== endDate) {
      return res.status(400).json({
        success: false,
        message: "A comp-off must be for one date."
      });
    }

    if (status && !["pending", "approved", "rejected"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid time-off status."
      });
    }

    const employee = await Employee.findById(employeeId);

    if (!employee || employee.status !== "active") {
      return res.status(404).json({
        success: false,
        message: "Active employee not found."
      });
    }

    const requestedStatus = status || "pending";

    // Prevent overlapping pending/approved time-off records.
    if (requestedStatus !== "rejected") {
      const overlap = await EmployeeTimeOff.findOne({
        employeeId,
        status: { $in: ["pending", "approved"] },
        startDate: { $lte: endDate },
        endDate: { $gte: startDate }
      });

      if (overlap) {
        return res.status(409).json({
          success: false,
          message: "This employee already has a pending or approved time-off request during these dates."
        });
      }
    }

    const timeOff = await EmployeeTimeOff.create({
      employeeId,
      type,
      startDate,
      endDate,
      reason: reason || "",
      status: requestedStatus
    });

    await timeOff.populate("employeeId", "name employeeCode");

    let revalidation = null;

    if (requestedStatus === "approved") {
      revalidation = await revalidateAffectedRoster({
        employeeId,
        startDate,
        endDate
      });

      await createNotification({
        type: "leave_approved",
        title: "Leave approved",
        message: `${timeOff.employeeId?.name || "Employee"} has approved leave from ${startDate} to ${endDate}.`,
        eventKey: `time-off-created:${timeOff._id}:approved`
      });
    }

    res.status(201).json({
      success: true,
      message: "Time-off record created successfully.",
      timeOff,
      revalidation: revalidation
        ? {
            affectedEntries: revalidation.affectedEntries,
            affectedGaps: revalidation.affectedGaps
          }
        : null
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Approve, reject or return a request to pending.
const updateTimeOffStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!validId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid time-off ID."
      });
    }

    if (!["pending", "approved", "rejected"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid status."
      });
    }

    const timeOff = await EmployeeTimeOff.findById(id);

    if (!timeOff) {
      return res.status(404).json({
        success: false,
        message: "Time-off record not found."
      });
    }

    const previousStatus = timeOff.status;

    if (status !== "rejected") {
      const overlap = await EmployeeTimeOff.findOne({
        _id: { $ne: id },
        employeeId: timeOff.employeeId,
        status: { $in: ["pending", "approved"] },
        startDate: { $lte: timeOff.endDate },
        endDate: { $gte: timeOff.startDate }
      });

      if (overlap) {
        return res.status(409).json({
          success: false,
          message: "Another pending or approved time-off record overlaps these dates."
        });
      }
    }

    timeOff.status = status;
    await timeOff.save();
    await timeOff.populate("employeeId", "name employeeCode");

    let revalidation = null;

    if (previousStatus === "approved" || status === "approved") {
      revalidation = await revalidateAffectedRoster({
        employeeId: timeOff.employeeId,
        startDate: timeOff.startDate,
        endDate: timeOff.endDate
      });
    }

    await createNotification({
      type: status === "approved" ? "leave_approved" : "leave_rejected",
      title: status === "approved"
        ? "Leave approved"
        : status === "rejected"
          ? "Leave rejected"
          : "Leave status updated",
      message: `${timeOff.employeeId?.name || "Employee"} time off is ${status}.`,
      eventKey: `time-off-status:${id}:${status}:${timeOff.startDate}:${timeOff.endDate}`
    });

    res.status(200).json({
      success: true,
      message: `Time-off request ${status}.`,
      timeOff,
      revalidation: revalidation
        ? {
            affectedEntries: revalidation.affectedEntries,
            affectedGaps: revalidation.affectedGaps
          }
        : null
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

const deleteTimeOff = async (req, res) => {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid time-off ID."
      });
    }

    const existing = await EmployeeTimeOff.findById(req.params.id);

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Time-off record not found."
      });
    }

    const deleted = await EmployeeTimeOff.findByIdAndDelete(
      req.params.id
    );

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Time-off record not found."
      });
    }

    let revalidation = null;

    if (deleted.status === "approved") {
      revalidation = await revalidateAffectedRoster({
        employeeId: deleted.employeeId,
        startDate: deleted.startDate,
        endDate: deleted.endDate
      });
    }

    res.status(200).json({
      success: true,
      message: "Time-off record deleted successfully.",
      revalidation: revalidation
        ? {
            affectedEntries: revalidation.affectedEntries,
            affectedGaps: revalidation.affectedGaps
          }
        : null
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Add a company-wide holiday.
const createHoliday = async (req, res) => {
  try {
    const { holidayName, date, description } = req.body;

    if (!holidayName?.trim() || !isValidDate(date)) {
      return res.status(400).json({
        success: false,
        message: "Holiday name and a valid date are required."
      });
    }

    const holiday = await CompanyHoliday.create({
      holidayName: holidayName.trim(),
      date,
      description: description || ""
    });

    res.status(201).json({
      success: true,
      message: "Public holiday added successfully.",
      holiday
    });
  } catch (error) {
    res.status(error.code === 11000 ? 409 : 500).json({
      success: false,
      message: error.code === 11000
        ? "A holiday is already registered for this date."
        : error.message
    });
  }
};

const updateHoliday = async (req, res) => {
  try {
    const { holidayName, date, description } = req.body;

    if (!validId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid holiday ID."
      });
    }

    if (!holidayName?.trim() || !isValidDate(date)) {
      return res.status(400).json({
        success: false,
        message: "Holiday name and a valid date are required."
      });
    }

    const holiday = await CompanyHoliday.findByIdAndUpdate(
      req.params.id,
      {
        holidayName: holidayName.trim(),
        date,
        description: description || ""
      },
      { new: true, runValidators: true }
    );

    if (!holiday) {
      return res.status(404).json({
        success: false,
        message: "Holiday not found."
      });
    }

    res.status(200).json({
      success: true,
      message: "Holiday updated successfully.",
      holiday
    });
  } catch (error) {
    res.status(error.code === 11000 ? 409 : 500).json({
      success: false,
      message: error.code === 11000
        ? "A holiday is already registered for this date."
        : error.message
    });
  }
};

const deleteHoliday = async (req, res) => {
  try {
    if (!validId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid holiday ID."
      });
    }

    const deleted = await CompanyHoliday.findByIdAndDelete(
      req.params.id
    );

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Holiday not found."
      });
    }

    res.status(200).json({
      success: true,
      message: "Holiday deleted successfully."
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

module.exports = {
  getAvailability,
  updateWeeklyOffs,
  createTimeOff,
  updateTimeOffStatus,
  deleteTimeOff,
  createHoliday,
  updateHoliday,
  deleteHoliday
};
