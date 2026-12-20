
const test = require("node:test");
const assert = require("node:assert/strict");

const BrandProcess = require("../models/BrandProcess");
const EmployeeAssignment = require("../models/EmployeeAssignment");
const EmployeeAvailability = require("../models/EmployeeAvailability");
const EmployeeTimeOff = require("../models/EmployeeTimeOff");
const RosterEntry = require("../models/RosterEntry");
const RosterGap = require("../models/RosterGap");

const {
  revalidateAffectedRoster,
  getCoverageGapReason
} = require("../controllers/roster");

const createQuery = result => {
  const query = {
    populate() {
      return query;
    },

    select() {
      return query;
    },

    lean() {
      return query;
    },

    then(resolve, reject) {
      return Promise.resolve(result).then(resolve, reject);
    }
  };

  return query;
};

const runGapRevalidation = async (context, timeOffRecords) => {
  const date = "2099-02-02";
  const processId = "process-1";

  const existingGap = {
    date,
    brandProcessId: processId
  };

  const process = {
    _id: processId,
    brandId: {
      _id: "brand-1",
      status: "active"
    },
    status: "active",
    operatingDays: [0, 1, 2, 3, 4, 5, 6],
    holidayPolicy: "operate",
    minimumStaffingByDay: [
      {
        dayOfWeek: 1,
        minimumStaff: 3
      }
    ]
  };

  const assignments = [
    {
      employeeId: {
        _id: "employee-1",
        status: "active"
      }
    },
    {
      employeeId: {
        _id: "employee-2",
        status: "active"
      }
    }
  ];

  const availabilityRecords = [
    {
      employeeId: "employee-1",
      weeklyOffDays: [1]
    }
  ];

  let savedGapUpdate = null;

  context.mock.method(RosterEntry, "find", () => {
    return createQuery([]);
  });

  context.mock.method(RosterEntry, "countDocuments", async () => 1);

  context.mock.method(BrandProcess, "findById", () => {
    return createQuery(process);
  });

  context.mock.method(EmployeeAssignment, "find", () => {
    return createQuery(assignments);
  });

  context.mock.method(EmployeeAvailability, "find", () => {
    return createQuery(availabilityRecords);
  });

  context.mock.method(EmployeeTimeOff, "find", () => {
    return createQuery(timeOffRecords);
  });

  context.mock.method(RosterGap, "find", () => {
    return createQuery([existingGap]);
  });

  context.mock.method(RosterGap, "findOneAndUpdate", async (filter, update) => {
    savedGapUpdate = update;
    return existingGap;
  });

  await revalidateAffectedRoster({
    months: ["2099-02"]
  });

  assert.ok(savedGapUpdate, "Expected the gap to be recalculated");

  return savedGapUpdate.$set;
};

test("batch gap recalculation excludes employees on weekly off and approved leave", async context => {
  const result = await runGapRevalidation(context, [
    {
      employeeId: "employee-2"
    }
  ]);

  assert.equal(result.assignedStaff, 1);
  assert.equal(result.requiredStaff, 3);
  assert.equal(result.missingStaff, 2);

  assert.equal(
    result.reason,
    getCoverageGapReason(2, 0)
  );
});

test("batch gap recalculation counts employees who are available", async context => {
  const result = await runGapRevalidation(context, []);

  assert.equal(result.assignedStaff, 1);
  assert.equal(result.requiredStaff, 3);
  assert.equal(result.missingStaff, 2);

  assert.equal(
    result.reason,
    getCoverageGapReason(2, 1)
  );
});
