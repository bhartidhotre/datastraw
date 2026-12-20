const Employee = require("../models/Employee");
const Pod = require("../models/Pod");
const Brand = require("../models/Brand");
const BrandProcess = require("../models/BrandProcess");
const EmployeeAssignment = require("../models/EmployeeAssignment");
const EmployeeTimeOff = require("../models/EmployeeTimeOff");
const RosterEntry = require("../models/RosterEntry");
const RosterGap = require("../models/RosterGap");

const isValidMonth = month =>
  typeof month === "string" &&
  /^\d{4}-(0[1-9]|1[0-2])$/.test(month);

const getMonthBounds = month => {
  const [year, monthNumber] = month.split("-").map(Number);
  const lastDay = new Date(
    Date.UTC(year, monthNumber, 0)
  ).getUTCDate();

  return {
    first: `${month}-01`,
    last: `${month}-${String(lastDay).padStart(2, "0")}`
  };
};

const getDashboard = async (req, res) => {
  try {
    let month = req.query.month;

    if (month && !isValidMonth(month)) {
      return res.status(400).json({
        success: false,
        message: "Provide month in YYYY-MM format."
      });
    }

    if (!month) {
      const latestEntry = await RosterEntry.findOne()
        .sort({ month: -1 })
        .select("month");

      month = latestEntry?.month || null;
    }

    const monthBounds = month ? getMonthBounds(month) : null;

    const [
      employees,
      pods,
      brands,
      processes,
      assignments,
      rosterEntries,
      rosterGaps,
      activeLeave
    ] = await Promise.all([
      Employee.find().select("_id name podId status"),
      Pod.find().select("_id podName"),
      Brand.find().select("_id brandName status"),
      BrandProcess.find().select("_id processName brandId status"),
      EmployeeAssignment.find().select(
        "_id employeeId brandId brandProcessId status"
      ),
      month
        ? RosterEntry.find({ month })
            .populate("brandId", "brandName")
            .populate("employeeId", "podId")
        : Promise.resolve([]),
      month ? RosterGap.find({ month }) : Promise.resolve([]),
      month
        ? EmployeeTimeOff.find({
            status: "approved",
            startDate: { $lte: monthBounds.last },
            endDate: { $gte: monthBounds.first }
          }).select("employeeId")
        : Promise.resolve([])
    ]);

    const activeEmployees = employees.filter(
      employee => employee.status === "active"
    ).length;

    const inactiveEmployees = employees.length - activeEmployees;

    const podCounts = new Map();

    employees.forEach(employee => {
      const key = String(employee.podId || "unassigned");
      podCounts.set(key, (podCounts.get(key) || 0) + 1);
    });

    const podDistribution = pods
      .map(pod => ({
        name: pod.podName,
        count: podCounts.get(String(pod._id)) || 0
      }))
      .concat(
        podCounts.get("unassigned")
          ? [{
              name: "Unassigned",
              count: podCounts.get("unassigned")
            }]
          : []
      );

    const brandCounts = new Map();

    rosterEntries.forEach(entry => {
      const name =
        entry.brandId?.brandName || "Unknown brand";
      brandCounts.set(name, (brandCounts.get(name) || 0) + 1);
    });

    const brandDistribution = brands.map(brand => ({
      name: brand.brandName,
      count: brandCounts.get(brand.brandName) || 0
    }));

    const unresolvedConflicts = rosterEntries.filter(
      entry => entry.conflictStatus === "conflict"
    ).length;

    const employeesOnLeave = new Set(
      activeLeave.map(record => String(record.employeeId))
    ).size;

    res.status(200).json({
      success: true,
      month,
      stats: {
        totalEmployees: employees.length,
        activeEmployees,
        inactiveEmployees,
        totalPods: pods.length,
        totalBrands: brands.length,
        totalProcesses: processes.length,
        totalAssignments: assignments.length,
        activeAssignments: assignments.filter(
          assignment => assignment.status === "active"
        ).length,
        totalRosterEntries: rosterEntries.length,
        coverageGaps: rosterGaps.filter(
          gap => gap.missingStaff > 0 || gap.missingStaff === null
        ).length,
        unresolvedConflicts,
        employeesOnLeave
      },
      podDistribution,
      brandDistribution
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

module.exports = { getDashboard };
