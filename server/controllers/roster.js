
const mongoose = require("mongoose");

const Employee = require("../models/Employee");
const Brand = require("../models/Brand");
const BrandProcess = require("../models/BrandProcess");
const EmployeeAssignment = require("../models/EmployeeAssignment");
const EmployeeAvailability = require("../models/EmployeeAvailability");
const EmployeeTimeOff = require("../models/EmployeeTimeOff");
const CompanyHoliday = require("../models/CompanyHoliday");
const RosterEntry = require("../models/RosterEntry");
const RosterGap = require("../models/RosterGap");
const { createNotification } = require("./notifications");

const isValidMonth = month =>
  typeof month === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(month);

const isValidRosterDate = date => {
  if (
    typeof date !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date)
  ) {
    return false;
  }

  const parsedDate = new Date(`${date}T00:00:00.000Z`);

  return !Number.isNaN(parsedDate.getTime()) &&
    parsedDate.toISOString().slice(0, 10) === date;
};

const getRosterScopeFilter = ({
  months = [],
  startDate = null,
  endDate = null
}) => {
  if (!Array.isArray(months)) {
    throw new Error("Provide a roster month or complete date range for revalidation.");
  }

  const hasMonthScope = months.length > 0;
  const hasDateScope = startDate !== null || endDate !== null;

  if (hasMonthScope && hasDateScope) {
    throw new Error("Use either a roster month or a date range for revalidation, not both.");
  }

  if (hasMonthScope) {
    if (!months.every(isValidMonth)) {
      throw new Error("Provide valid roster months in YYYY-MM format.");
    }

    return { month: { $in: months } };
  }

  if (
    !isValidRosterDate(startDate) ||
    !isValidRosterDate(endDate) ||
    endDate < startDate
  ) {
    throw new Error("Provide a complete valid date range for roster revalidation.");
  }

  return { date: { $gte: startDate, $lte: endDate } };
};

const getMonthDates = month => {
  const [year, monthNumber] = month.split("-").map(Number);
  const totalDays = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();

  return Array.from({ length: totalDays }, (_, index) => {
    const day = String(index + 1).padStart(2, "0");
    return `${month}-${day}`;
  });
};

const getDayOfWeek = date =>
  new Date(`${date}T00:00:00.000Z`).getUTCDay();

const isWithinTimeOff = (date, timeOff) =>
  timeOff.startDate <= date && timeOff.endDate >= date;

const getDocumentId = value =>
  value && value._id ? value._id : value;

const getCoverageGapReason = (
  activeAssignmentCount,
  eligibleCandidateCount
) => {
  if (activeAssignmentCount === 0) {
    return "No active primary or backup employee is assigned to this process.";
  }

  if (eligibleCandidateCount === 0) {
    return "Active assignments exist, but all assigned employees are unavailable because of weekly offs or approved leave/comp-off.";
  }

  return "Some assigned employees are eligible, but not enough are free to meet minimum staffing. Others may already be assigned to another process.";
};

const isValidEntryCoverage = async entry => {
  const employeeId = getDocumentId(entry.employeeId);
  const brandProcessId = getDocumentId(entry.brandProcessId);

  const [employee, process, assignment, availability, timeOff, holiday] =
    await Promise.all([
      Employee.findById(employeeId),
      BrandProcess.findById(brandProcessId).populate("brandId"),
      EmployeeAssignment.findOne({
        employeeId,
        brandProcessId,
        status: "active"
      }),
      EmployeeAvailability.findOne({ employeeId }),
      EmployeeTimeOff.findOne({
        employeeId,
        status: "approved",
        startDate: { $lte: entry.date },
        endDate: { $gte: entry.date }
      }),
      CompanyHoliday.findOne({ date: entry.date })
    ]);

  if (!employee || employee.status !== "active") {
    return "Employee is inactive.";
  }

  if (!assignment) {
    return "Employee no longer has an active assignment to this process.";
  }

  if (!process || process.status !== "active") {
    return "The process is inactive.";
  }

  if (!process.brandId || process.brandId.status !== "active") {
    return "The brand is inactive.";
  }

  const dayOfWeek = getDayOfWeek(entry.date);

  if (!(process.operatingDays || []).includes(dayOfWeek)) {
    return "The employee is assigned outside the process operating days.";
  }

  if (holiday && process.holidayPolicy === "off") {
    return "The process is closed for a company holiday.";
  }

  if ((availability?.weeklyOffDays || []).includes(dayOfWeek)) {
    return "Employee availability has changed: this date is now a weekly off.";
  }

  if (timeOff) {
    return "Employee has approved leave or comp-off on this date.";
  }

  return "";
};


const recalculateGap = async (date, brandProcessId) => {
  const process = await BrandProcess.findById(brandProcessId)
    .populate("brandId");

  if (!process) {
    await RosterGap.deleteOne({ date, brandProcessId });
    return null;
  }

  const brandId = getDocumentId(process.brandId);

  if (!brandId) {
    await RosterGap.findOneAndUpdate(
      { date, brandProcessId },
      {
        $set: {
          month: date.slice(0, 7),
          brandId: null,
          requiredStaff: null,
          assignedStaff: 0,
          missingStaff: null,
          reason: "The process has no valid brand reference."
        }
      },
      { upsert: false, new: true }
    );

    return RosterGap.findOne({ date, brandProcessId });
  }

  const dayOfWeek = getDayOfWeek(date);

  const staffing = (process.minimumStaffingByDay || []).find(
    item => item.dayOfWeek === dayOfWeek
  );

  if (!staffing) {
    await RosterGap.findOneAndUpdate(
      { date, brandProcessId },
      {
        $set: {
          month: date.slice(0, 7),
          brandId,
          requiredStaff: null,
          assignedStaff: 0,
          missingStaff: null,
          reason: "Minimum staffing is not configured for this weekday."
        }
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    return RosterGap.findOne({ date, brandProcessId });
  }

  if (
    !(process.operatingDays || []).includes(dayOfWeek) ||
    (
      process.holidayPolicy === "off" &&
      await CompanyHoliday.exists({ date })
    ) ||
    staffing.minimumStaff === 0
  ) {
    await RosterGap.deleteOne({ date, brandProcessId });
    return null;
  }

  // Fetch independent data together instead of sequentially.
  const [
    assignedStaff,
    activeAssignmentRecords
  ] = await Promise.all([
    RosterEntry.countDocuments({
      date,
      brandProcessId,
      conflictStatus: { $ne: "conflict" }
    }),

    EmployeeAssignment.find({
      brandProcessId,
      status: "active"
    })
      .populate("employeeId", "status")
      .lean()
  ]);

  const missingStaff = Math.max(
    0,
    staffing.minimumStaff - assignedStaff
  );

  if (missingStaff === 0) {
    await RosterGap.deleteOne({ date, brandProcessId });
    return null;
  }

  // Keep only active employees with valid IDs.
  const eligibleAssignments = activeAssignmentRecords.filter(
    assignment =>
      assignment.employeeId &&
      assignment.employeeId.status === "active"
  );

  const employeeIds = [
    ...new Set(
      eligibleAssignments.map(assignment =>
        String(getDocumentId(assignment.employeeId))
      )
    )
  ];

  let eligibleCandidateCount = 0;

  if (employeeIds.length > 0) {
    // Fetch all availability and approved leave records in two queries.
    const [
      availabilityRecords,
      timeOffRecords
    ] = await Promise.all([
      EmployeeAvailability.find({
        employeeId: { $in: employeeIds }
      }).lean(),

      EmployeeTimeOff.find({
        employeeId: { $in: employeeIds },
        status: "approved",
        startDate: { $lte: date },
        endDate: { $gte: date }
      })
        .select("employeeId")
        .lean()
    ]);

    const availabilityByEmployee = new Map(
      availabilityRecords.map(record => [
        String(record.employeeId),
        record
      ])
    );

    const employeesOnTimeOff = new Set(
      timeOffRecords.map(record =>
        String(record.employeeId)
      )
    );

    for (const employeeId of employeeIds) {
      const availability = availabilityByEmployee.get(employeeId);

      const hasWeeklyOff = (
        availability?.weeklyOffDays || []
      ).includes(dayOfWeek);

      const hasApprovedTimeOff = employeesOnTimeOff.has(employeeId);

      if (!hasWeeklyOff && !hasApprovedTimeOff) {
        eligibleCandidateCount++;
      }
    }
  }

  const gap = await RosterGap.findOneAndUpdate(
    { date, brandProcessId },
    {
      $set: {
        month: date.slice(0, 7),
        brandId,
        requiredStaff: staffing.minimumStaff,
        assignedStaff,
        missingStaff,
        reason: getCoverageGapReason(
          activeAssignmentRecords.length,
          eligibleCandidateCount
        )
      }
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  return gap;
};


const loadBatchRevalidationContext = async entries => {
  if (!entries.length) {
    return {
      employees: new Map(),
      processes: new Map(),
      assignments: new Set(),
      availabilities: new Map(),
      timeOffs: new Map(),
      holidays: new Set(),
      duplicateCounts: new Map()
    };
  }

  const employeeIds = [
    ...new Set(entries.map(entry => String(getDocumentId(entry.employeeId))))
  ];

  const processIds = [
    ...new Set(entries.map(entry => String(getDocumentId(entry.brandProcessId))))
  ];

  const dates = [...new Set(entries.map(entry => entry.date))].sort();

  const [employeeRecords, processRecords, assignmentRecords,
    availabilityRecords, timeOffRecords, holidayRecords, duplicateRecords] =
    await Promise.all([
      Employee.find({ _id: { $in: employeeIds } }).lean(),

      BrandProcess.find({ _id: { $in: processIds } })
        .populate("brandId", "status")
        .lean(),

      EmployeeAssignment.find({
        employeeId: { $in: employeeIds },
        brandProcessId: { $in: processIds },
        status: "active"
      }).lean(),

      EmployeeAvailability.find({
        employeeId: { $in: employeeIds }
      }).lean(),

      EmployeeTimeOff.find({
        employeeId: { $in: employeeIds },
        status: "approved",
        startDate: { $lte: dates[dates.length - 1] },
        endDate: { $gte: dates[0] }
      }).lean(),

      CompanyHoliday.find({
        date: { $in: dates }
      }).select("date").lean(),

      RosterEntry.find({
        date: { $in: dates },
        employeeId: { $in: employeeIds }
      }).select("date employeeId").lean()
    ]);

  const employees = new Map(
    employeeRecords.map(employee => [
      String(employee._id),
      employee
    ])
  );

  const processes = new Map(
    processRecords.map(process => [
      String(process._id),
      process
    ])
  );

  const assignments = new Set(
    assignmentRecords.map(assignment =>
      `${String(assignment.employeeId)}|${String(assignment.brandProcessId)}`
    )
  );

  const availabilities = new Map(
    availabilityRecords.map(availability => [
      String(availability.employeeId),
      availability
    ])
  );

  const timeOffs = new Map();

  for (const timeOff of timeOffRecords) {
    const id = String(timeOff.employeeId);

    if (!timeOffs.has(id)) {
      timeOffs.set(id, []);
    }

    timeOffs.get(id).push(timeOff);
  }

  const holidays = new Set(
    holidayRecords.map(holiday => holiday.date)
  );

  const duplicateCounts = new Map();

  for (const record of duplicateRecords) {
    const key = `${record.date}|${String(record.employeeId)}`;

    duplicateCounts.set(
      key,
      (duplicateCounts.get(key) || 0) + 1
    );
  }

  return {
    employees,
    processes,
    assignments,
    availabilities,
    timeOffs,
    holidays,
    duplicateCounts
  };
};

const getBatchEntryConflictReason = (entry, context) => {
  const employeeId = String(getDocumentId(entry.employeeId));
  const processId = String(getDocumentId(entry.brandProcessId));

  const employee = context.employees.get(employeeId);
  const process = context.processes.get(processId);
  const availability = context.availabilities.get(employeeId);
  const employeeTimeOff = context.timeOffs.get(employeeId) || [];

  if (!employee || employee.status !== "active") {
    return "Employee is inactive.";
  }

  if (!context.assignments.has(`${employeeId}|${processId}`)) {
    return "Employee no longer has an active assignment to this process.";
  }

  if (!process || process.status !== "active") {
    return "The process is inactive.";
  }

  if (!process.brandId || process.brandId.status !== "active") {
    return "The brand is inactive.";
  }

  const dayOfWeek = getDayOfWeek(entry.date);

  if (!(process.operatingDays || []).includes(dayOfWeek)) {
    return "The employee is assigned outside the process operating days.";
  }

  if (
    context.holidays.has(entry.date) &&
    process.holidayPolicy === "off"
  ) {
    return "The process is closed for a company holiday.";
  }

  if ((availability?.weeklyOffDays || []).includes(dayOfWeek)) {
    return "Employee availability has changed: this date is now a weekly off.";
  }

  if (employeeTimeOff.some(timeOff => isWithinTimeOff(entry.date, timeOff))) {
    return "Employee has approved leave or comp-off on this date.";
  }

  const duplicateKey = `${entry.date}|${employeeId}`;

  if ((context.duplicateCounts.get(duplicateKey) || 0) > 1) {
    return "Employee is assigned to overlapping processes on this date.";
  }

  return "";
};



const revalidateAffectedRoster = async ({
  months = [],
  employeeId = null,
  startDate = null,
  endDate = null
} = {}) => {
  const scopeFilter = getRosterScopeFilter({
    months,
    startDate,
    endDate
  });

  const entryFilter = { ...scopeFilter };

  if (employeeId) {
    entryFilter.employeeId = getDocumentId(employeeId);
  }

  // Fetch only the fields needed for validation.
  const entries = await RosterEntry.find(entryFilter)
    .select("_id date employeeId brandProcessId")
    .lean();

  // Fetch all validation data in batches.
  const context = await loadBatchRevalidationContext(entries);

  const affectedKeys = new Map();
  const revalidatedAt = new Date();

  const operations = [];

  for (const entry of entries) {
    const reason = getBatchEntryConflictReason(entry, context);

    operations.push({
      updateOne: {
        filter: { _id: entry._id },
        update: {
          $set: {
            conflictStatus: reason ? "conflict" : "clear",
            conflictReason: reason,
            revalidatedAt
          }
        }
      }
    });

    const processId = getDocumentId(entry.brandProcessId);
    const key = `${entry.date}|${String(processId)}`;

    affectedKeys.set(key, {
      date: entry.date,
      brandProcessId: processId
    });
  }

  // Update all roster entries in one bulk operation.
  if (operations.length > 0) {
    await RosterEntry.bulkWrite(operations, {
      ordered: true
    });
  }

  // Include existing gaps in the affected scope.
  const affectedGaps = await RosterGap.find(scopeFilter)
    .select("date brandProcessId")
    .lean();

  for (const gap of affectedGaps) {
    const key = `${gap.date}|${String(gap.brandProcessId)}`;

    affectedKeys.set(key, {
      date: gap.date,
      brandProcessId: gap.brandProcessId
    });
  }

  // Recalculate coverage gaps.
  const gaps = [];

  for (const affected of affectedKeys.values()) {
    const gap = await recalculateGap(
      affected.date,
      affected.brandProcessId
    );

    if (gap) {
      gaps.push(gap);
    }
  }

  return {
    affectedEntries: entries.length,
    affectedGaps: gaps.length,
    gaps
  };
};


// GET roster entries and coverage gaps for a month.
const getRoster = async (req, res) => {
  try {
    const { month, podId, brandId, processId } = req.query;

    if (!isValidMonth(month)) {
      return res.status(400).json({
        success: false,
        message: "Provide month in YYYY-MM format."
      });
    }

    for (const [name, id] of [
      ["podId", podId],
      ["brandId", brandId],
      ["processId", processId]
    ]) {
      if (id && !mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({
          success: false,
          message: `Invalid ${name}.`
        });
      }
    }

    let podEmployeeIds = null;
    let podProcessIds = null;

    if (podId) {
      const podEmployees = await Employee.find({ podId }).select("_id");
      podEmployeeIds = podEmployees.map(employee => employee._id);

      const podAssignments = await EmployeeAssignment.find({
        employeeId: { $in: podEmployeeIds },
        status: "active"
      }).select("brandProcessId");

      podProcessIds = [
        ...new Set(
          podAssignments.map(assignment =>
            String(assignment.brandProcessId)
          )
        )
      ];
    }

    const entryFilter = { month };

    if (brandId) entryFilter.brandId = brandId;
    if (processId) entryFilter.brandProcessId = processId;
    if (podEmployeeIds) entryFilter.employeeId = { $in: podEmployeeIds };

    const gapFilter = { month };

    if (brandId) gapFilter.brandId = brandId;
    if (podProcessIds) {
      if (processId) {
        gapFilter.brandProcessId = podProcessIds.includes(String(processId))
          ? processId
          : { $in: [] };
      } else {
        gapFilter.brandProcessId = { $in: podProcessIds };
      }
    } else if (processId) {
      gapFilter.brandProcessId = processId;
    }

    const [entries, gaps] = await Promise.all([
      RosterEntry.find(entryFilter)
        .populate({
          path: "employeeId",
          select: "name employeeCode status podId",
          populate: {
            path: "podId",
            select: "podName podCode"
          }
        })
        .populate("brandId", "brandName brandCode")
        .populate("brandProcessId", "processName processCode")
        .sort({ date: 1 }),
      RosterGap.find(gapFilter)
        .populate("brandId", "brandName brandCode")
        .populate("brandProcessId", "processName processCode")
        .sort({ date: 1 })
    ]);

    res.status(200).json({
      success: true,
      month,
      entries,
      gaps
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Generate a monthly roster.
const generateRoster = async (req, res) => {
  try {
    const { month } = req.body;

    if (!isValidMonth(month)) {
      return res.status(400).json({
        success: false,
        message: "Provide month in YYYY-MM format."
      });
    }

    // Prevent accidental overwriting of an existing roster.
    const [existingEntries, existingGaps] = await Promise.all([
      RosterEntry.countDocuments({ month }),
      RosterGap.countDocuments({ month })
    ]);

    if (existingEntries > 0 || existingGaps > 0) {
      return res.status(409).json({
        success: false,
        message: "A roster already exists for this month. Existing schedules are protected from accidental regeneration."
      });
    }

    const [
      processes,
      assignments,
      availabilities,
      timeOffs,
      holidays
    ] = await Promise.all([
      BrandProcess.find({ status: "active" }).populate("brandId"),
      EmployeeAssignment.find({ status: "active" }).populate("employeeId"),
      EmployeeAvailability.find(),
      EmployeeTimeOff.find({ status: "approved" }),
      CompanyHoliday.find()
    ]);

    const activeProcesses = processes.filter(
      process =>
        process.brandId &&
        process.brandId.status === "active"
    );

    const activeAssignments = assignments.filter(
      assignment =>
        assignment.employeeId &&
        assignment.employeeId.status === "active" &&
        assignment.brandProcessId
    );

    const availabilityMap = new Map(
      availabilities.map(item => [
        String(item.employeeId),
        item.weeklyOffDays || []
      ])
    );

    const approvedTimeOffMap = new Map();

    timeOffs.forEach(item => {
      const key = String(item.employeeId);

      if (!approvedTimeOffMap.has(key)) {
        approvedTimeOffMap.set(key, []);
      }

      approvedTimeOffMap.get(key).push(item);
    });

    const holidayDates = new Set(
      holidays.map(item => item.date)
    );

    const assignmentsByProcess = new Map();

    activeAssignments.forEach(assignment => {
      const key = String(assignment.brandProcessId);

      if (!assignmentsByProcess.has(key)) {
        assignmentsByProcess.set(key, []);
      }

      assignmentsByProcess.get(key).push(assignment);
    });

    const dates = getMonthDates(month);
    const rosterEntries = [];
    const rosterGaps = [];

    // Track workload to spread assignments more fairly.
    const monthlyWorkload = new Map();

    // Track employees already allocated on each date.
    const dailyAllocatedEmployees = new Map();

    for (const date of dates) {
      const dayOfWeek = getDayOfWeek(date);

      const availableProcesses = activeProcesses.filter(process => {
        if (!(process.operatingDays || []).includes(dayOfWeek)) {
          return false;
        }

        if (
          holidayDates.has(date) &&
          process.holidayPolicy === "off"
        ) {
          return false;
        }

        return true;
      });

      const dailyTasks = [];

      for (const process of availableProcesses) {
        const staffing = (process.minimumStaffingByDay || []).find(
          item => item.dayOfWeek === dayOfWeek
        );

        if (!staffing) {
          dailyTasks.push({
            process,
            requiredStaff: null,
            candidates: [],
            configurationError: true
          });

          continue;
        }

        const processAssignments =
          assignmentsByProcess.get(String(process._id)) || [];

        const candidates = processAssignments.filter(assignment => {
          const employee = assignment.employeeId;

          if (!employee || employee.status !== "active") {
            return false;
          }

          const employeeId = String(employee._id);
          const weeklyOffs = availabilityMap.get(employeeId) || [];

          if (weeklyOffs.includes(dayOfWeek)) {
            return false;
          }

          const employeeTimeOff =
            approvedTimeOffMap.get(employeeId) || [];

          if (
            employeeTimeOff.some(item =>
              isWithinTimeOff(date, item)
            )
          ) {
            return false;
          }

          return true;
        });

        dailyTasks.push({
          process,
          requiredStaff: staffing.minimumStaff,
          candidates,
          activeAssignmentCount: processAssignments.length,
          configurationError: false
        });
      }

      // Schedule processes with fewer choices first.
      dailyTasks.sort(
        (a, b) => a.candidates.length - b.candidates.length
      );

      const allocatedToday = new Set();

      dailyAllocatedEmployees.set(date, allocatedToday);

      for (const task of dailyTasks) {
        const process = task.process;
        const processId = String(process._id);
        const brandId = String(process.brandId._id);

        if (task.configurationError) {
          rosterGaps.push({
            date,
            month,
            brandId,
            brandProcessId: process._id,
            requiredStaff: null,
            assignedStaff: 0,
            missingStaff: null,
            reason: "Minimum staffing is not configured for this weekday."
          });

          continue;
        }

        const requiredStaff = task.requiredStaff;

        if (requiredStaff === 0) {
          continue;
        }

        const eligibleCandidates = task.candidates
          .filter(assignment =>
            !allocatedToday.has(String(assignment.employeeId._id))
          )
          .sort((a, b) => {
            // Primary employees are preferred.
            if (a.assignmentType !== b.assignmentType) {
              return a.assignmentType === "primary" ? -1 : 1;
            }

            // Among the same assignment type, balance monthly workload.
            const workloadA =
              monthlyWorkload.get(String(a.employeeId._id)) || 0;

            const workloadB =
              monthlyWorkload.get(String(b.employeeId._id)) || 0;

            if (workloadA !== workloadB) {
              return workloadA - workloadB;
            }

            return a.employeeId.employeeCode.localeCompare(
              b.employeeId.employeeCode
            );
          });

        let assignedStaff = 0;

        for (const assignment of eligibleCandidates) {
          if (assignedStaff >= requiredStaff) {
            break;
          }

          const employeeId = String(assignment.employeeId._id);

          allocatedToday.add(employeeId);

          monthlyWorkload.set(
            employeeId,
            (monthlyWorkload.get(employeeId) || 0) + 1
          );

          rosterEntries.push({
            date,
            month,
            employeeId,
            brandId,
            brandProcessId: process._id,
            assignmentType: assignment.assignmentType,
            source: "generated"
          });

          assignedStaff++;
        }

        if (assignedStaff < requiredStaff) {
          const missingStaff = requiredStaff - assignedStaff;

          rosterGaps.push({
            date,
            month,
            brandId,
            brandProcessId: process._id,
            requiredStaff,
            assignedStaff,
            missingStaff,
            reason: getCoverageGapReason(
              task.activeAssignmentCount,
              task.candidates.length
            )
          });
        }
      }
    }

    if (rosterEntries.length > 0) {
      await RosterEntry.insertMany(rosterEntries);
    }

    if (rosterGaps.length > 0) {
      await RosterGap.insertMany(rosterGaps);
    }

    await createNotification({
      type: "roster_generated",
      title: "Roster generated",
      message: `${month}: ${rosterEntries.length} assignments created and ${rosterGaps.length} coverage gaps recorded.`,
      eventKey: `roster-generated:${month}`
    });

    if (rosterGaps.length > 0) {
      await createNotification({
        type: "coverage_gap",
        title: "Coverage gaps require attention",
        message: `${rosterGaps.length} coverage gap(s) were identified for ${month}.`,
        eventKey: `coverage-gaps:${month}:${rosterGaps.length}`
      });
    }

    res.status(201).json({
      success: true,
      message: "Monthly roster generation completed.",
      month,
      totalAssignments: rosterEntries.length,
      totalCoverageGaps: rosterGaps.length,
      entries: rosterEntries,
      gaps: rosterGaps
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Reassign one roster entry without rebuilding the month.
const reassignEmployee = async (req, res) => {
  try {
    const { id } = req.params;
    const { employeeId } = req.body;

    if (
      !mongoose.Types.ObjectId.isValid(id) ||
      !mongoose.Types.ObjectId.isValid(employeeId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid roster entry or employee ID."
      });
    }

    const entry = await RosterEntry.findById(id);

    if (!entry) {
      return res.status(404).json({
        success: false,
        message: "Roster entry not found."
      });
    }

    const employee = await Employee.findById(employeeId);

    if (!employee || employee.status !== "active") {
      return res.status(400).json({
        success: false,
        message: "Selected employee is not active."
      });
    }

    const assignment = await EmployeeAssignment.findOne({
      employeeId,
      brandProcessId: entry.brandProcessId,
      status: "active"
    });

    if (!assignment) {
      return res.status(400).json({
        success: false,
        message: "This employee is not authorized for this process. Create an assignment first."
      });
    }

    const dayOfWeek = getDayOfWeek(entry.date);

    const availability = await EmployeeAvailability.findOne({
      employeeId
    });

    if ((availability?.weeklyOffDays || []).includes(dayOfWeek)) {
      return res.status(400).json({
        success: false,
        message: "This employee has a weekly off on this date."
      });
    }

    const approvedTimeOff = await EmployeeTimeOff.findOne({
      employeeId,
      status: "approved",
      startDate: { $lte: entry.date },
      endDate: { $gte: entry.date }
    });

    if (approvedTimeOff) {
      return res.status(400).json({
        success: false,
        message: "This employee has approved time off on this date."
      });
    }

    const alreadyAllocated = await RosterEntry.findOne({
      date: entry.date,
      employeeId,
      _id: { $ne: entry._id }
    });

    if (alreadyAllocated) {
      return res.status(409).json({
        success: false,
        message: "This employee is already assigned to another process on this date."
      });
    }

    entry.employeeId = employeeId;
    entry.assignmentType = assignment.assignmentType;
    entry.source = "manual";

    await entry.save();

    const assignedStaff = await RosterEntry.countDocuments({
      date: entry.date,
      brandProcessId: entry.brandProcessId
    });

    const gap = await RosterGap.findOne({
      date: entry.date,
      brandProcessId: entry.brandProcessId
    });

    if (gap && gap.requiredStaff !== null) {
      gap.assignedStaff = assignedStaff;
      gap.missingStaff = Math.max(0, gap.requiredStaff - assignedStaff);

      if (gap.missingStaff === 0) {
        await gap.deleteOne();
      } else {
        await gap.save();
      }
    }

    const updatedEntry = await RosterEntry.findById(entry._id)
      .populate("employeeId", "name employeeCode")
      .populate("brandId", "brandName brandCode")
      .populate("brandProcessId", "processName processCode");

    res.status(200).json({
      success: true,
      message: "Employee reassigned successfully.",
      entry: updatedEntry
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Add an authorized employee to an existing coverage gap.
const addEmployeeToGap = async (req, res) => {
  try {
    const { gapId } = req.params;
    const { employeeId } = req.body;

    if (
      !mongoose.Types.ObjectId.isValid(gapId) ||
      !mongoose.Types.ObjectId.isValid(employeeId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid coverage gap or employee ID."
      });
    }

    const gap = await RosterGap.findById(gapId);

    if (!gap) {
      return res.status(404).json({
        success: false,
        message: "Coverage gap no longer exists."
      });
    }

    if (gap.requiredStaff === null) {
      return res.status(400).json({
        success: false,
        message: "Minimum staffing is not configured for this gap."
      });
    }

    if (gap.missingStaff <= 0) {
      return res.status(409).json({
        success: false,
        message: "This coverage gap is already filled."
      });
    }

    const employee = await Employee.findById(employeeId);

    if (!employee || employee.status !== "active") {
      return res.status(400).json({
        success: false,
        message: "Selected employee is not active."
      });
    }

    const assignment = await EmployeeAssignment.findOne({
      employeeId,
      brandProcessId: gap.brandProcessId,
      status: "active"
    });

    if (!assignment) {
      return res.status(400).json({
        success: false,
        message: "This employee is not authorized for this process."
      });
    }

    const process = await BrandProcess.findById(gap.brandProcessId).populate("brandId");

    if (!process || process.status !== "active") {
      return res.status(400).json({
        success: false,
        message: "This process is inactive."
      });
    }

    if (!process.brandId || process.brandId.status !== "active") {
      return res.status(400).json({
        success: false,
        message: "This brand is inactive."
      });
    }

    const dayOfWeek = getDayOfWeek(gap.date);

    if (!(process.operatingDays || []).includes(dayOfWeek)) {
      return res.status(400).json({
        success: false,
        message: "This process does not operate on the gap date."
      });
    }

    const staffing = (process.minimumStaffingByDay || []).find(
      item => item.dayOfWeek === dayOfWeek
    );

    if (!staffing) {
      return res.status(400).json({
        success: false,
        message: "Minimum staffing is not configured for this weekday."
      });
    }

    if (gap.requiredStaff !== staffing.minimumStaff) {
      return res.status(409).json({
        success: false,
        message: "The gap changed. Revalidate the month before adding an employee."
      });
    }

    const holiday = await CompanyHoliday.findOne({ date: gap.date });

    if (holiday && process.holidayPolicy === "off") {
      return res.status(400).json({
        success: false,
        message: "This process is closed for a company holiday."
      });
    }

    const availability = await EmployeeAvailability.findOne({ employeeId });

    if ((availability?.weeklyOffDays || []).includes(dayOfWeek)) {
      return res.status(400).json({
        success: false,
        message: "This employee has a weekly off on this date."
      });
    }

    const approvedTimeOff = await EmployeeTimeOff.findOne({
      employeeId,
      status: "approved",
      startDate: { $lte: gap.date },
      endDate: { $gte: gap.date }
    });

    if (approvedTimeOff) {
      return res.status(400).json({
        success: false,
        message: "This employee has approved time off on this date."
      });
    }

    const duplicateForEmployee = await RosterEntry.findOne({
      date: gap.date,
      employeeId
    });

    if (duplicateForEmployee) {
      if (
        String(duplicateForEmployee.brandProcessId) ===
        String(gap.brandProcessId)
      ) {
        return res.status(409).json({
          success: false,
          message: "This employee is already added to this coverage gap."
        });
      }

      return res.status(409).json({
        success: false,
        message: "This employee is already assigned to another process on this date."
      });
    }

    const assignedStaff = await RosterEntry.countDocuments({
      date: gap.date,
      brandProcessId: gap.brandProcessId,
      conflictStatus: { $ne: "conflict" }
    });

    if (assignedStaff >= gap.requiredStaff) {
      await recalculateGap(gap.date, gap.brandProcessId);
      return res.status(409).json({
        success: false,
        message: "Coverage is already filled and the gap is stale."
      });
    }

    try {
      await RosterEntry.create({
        date: gap.date,
        month: gap.month,
        employeeId,
        brandId: gap.brandId,
        brandProcessId: gap.brandProcessId,
        assignmentType: assignment.assignmentType,
        source: "manual",
        conflictStatus: "clear",
        conflictReason: "",
        revalidatedAt: new Date()
      });
    } catch (error) {
      if (error.code === 11000) {
        return res.status(409).json({
          success: false,
          message: "This employee is already assigned on this date."
        });
      }
      throw error;
    }

    const updatedGap = await recalculateGap(
      gap.date,
      gap.brandProcessId
    );

    await createNotification({
      type: "employee_added",
      title: "Employee added to coverage gap",
      message: `${employee.name} was manually added to ${gap.date}.`,
      eventKey: `employee-added:${gap.date}:${gap.brandProcessId}:${employeeId}`
    });

    const entry = await RosterEntry.findOne({
      date: gap.date,
      employeeId,
      brandProcessId: gap.brandProcessId,
      source: "manual"
    })
      .populate("employeeId", "name employeeCode")
      .populate("brandId", "brandName brandCode")
      .populate("brandProcessId", "processName processCode");

    res.status(201).json({
      success: true,
      message: updatedGap
        ? "Employee added. The coverage gap is partially filled."
        : "Employee added. The coverage gap is complete.",
      entry,
      gap: updatedGap
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Revalidate existing entries only. This never regenerates or deletes entries.
const revalidateRoster = async (req, res) => {
  try {
    const { month } = req.params;

    if (!isValidMonth(month)) {
      return res.status(400).json({
        success: false,
        message: "Provide month in YYYY-MM format."
      });
    }

    const result = await revalidateAffectedRoster({ months: [month] });

    await createNotification({
      type: "roster_revalidated",
      title: "Roster revalidated",
      message: `${month}: ${result.affectedEntries} entries checked and ${result.affectedGaps} remaining gaps.`,
      eventKey: `roster-revalidated:${month}:${result.affectedEntries}:${result.affectedGaps}`
    });

    res.status(200).json({
      success: true,
      message: "Existing roster revalidated. No entries were deleted or regenerated.",
      month,
      ...result
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

module.exports = {
  getRoster,
  generateRoster,
  reassignEmployee,
  addEmployeeToGap,
  revalidateRoster,
  revalidateAffectedRoster,
  isValidEntryCoverage,
  getCoverageGapReason,
  getRosterScopeFilter
};
