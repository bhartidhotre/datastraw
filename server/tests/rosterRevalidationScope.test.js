
const test = require("node:test");
const assert = require("node:assert/strict");

const Employee = require("../models/Employee");
const EmployeeAvailability = require("../models/EmployeeAvailability");
const RosterEntry = require("../models/RosterEntry");
const RosterGap = require("../models/RosterGap");

const {
  revalidateAffectedRoster
} = require("../controllers/roster");

const {
  updateWeeklyOffs
} = require("../controllers/availability");

// Simulates a Mongoose query chain.
const createEmptyRosterQuery = () => {
  const query = {
    select() {
      return query;
    },

    populate() {
      return query;
    },

    lean() {
      return query;
    },

    then(resolve, reject) {
      return Promise.resolve([]).then(resolve, reject);
    }
  };

  return query;
};

const mockRosterQueries = context => {
  const calls = {
    entryFilters: [],
    gapFilters: [],
    entryBulkWrites: []
  };

  context.mock.method(RosterEntry, "find", filter => {
    calls.entryFilters.push(filter);
    return createEmptyRosterQuery();
  });

  context.mock.method(RosterEntry, "bulkWrite", operations => {
    calls.entryBulkWrites.push(operations);
    return Promise.resolve({ modifiedCount: operations.length });
  });

  context.mock.method(RosterGap, "find", filter => {
    calls.gapFilters.push(filter);
    return createEmptyRosterQuery();
  });

  return calls;
};

test("February 2099 availability revalidation scopes entry and gap queries to February", async context => {
  const calls = mockRosterQueries(context);

  await revalidateAffectedRoster({
    employeeId: "507f1f77bcf86cd799439011",
    months: ["2099-02"]
  });

  assert.deepEqual(calls.entryFilters, [{
    month: { $in: ["2099-02"] },
    employeeId: "507f1f77bcf86cd799439011"
  }]);

  assert.deepEqual(calls.gapFilters, [{
    month: { $in: ["2099-02"] }
  }]);

  assert.deepEqual(calls.entryBulkWrites, []);
});

test("date-range revalidation applies the same bounds to entries and gaps", async context => {
  const calls = mockRosterQueries(context);

  const dateScope = {
    startDate: "2099-02-10",
    endDate: "2099-02-20"
  };

  await revalidateAffectedRoster({
    employeeId: "507f1f77bcf86cd799439011",
    ...dateScope
  });

  const expectedDateFilter = {
    date: {
      $gte: dateScope.startDate,
      $lte: dateScope.endDate
    }
  };

  assert.deepEqual(calls.entryFilters, [{
    ...expectedDateFilter,
    employeeId: "507f1f77bcf86cd799439011"
  }]);

  assert.deepEqual(calls.gapFilters, [expectedDateFilter]);
});

test("missing availability scope is rejected before roster queries or writes", async context => {
  const calls = mockRosterQueries(context);

  const employeeFind = context.mock.method(
    Employee,
    "findById",
    async () => {
      throw new Error("Employee lookup must not run without a scope.");
    }
  );

  const availabilityUpdate = context.mock.method(
    EmployeeAvailability,
    "findOneAndUpdate",
    async () => {
      throw new Error("Availability must not change without a scope.");
    }
  );

  const response = {
    statusCode: null,
    body: null,

    status(code) {
      this.statusCode = code;
      return this;
    },

    json(body) {
      this.body = body;
      return this;
    }
  };

  await updateWeeklyOffs(
    {
      params: {
        employeeId: "507f1f77bcf86cd799439011"
      },
      body: {
        weeklyOffDays: [0]
      }
    },
    response
  );

  assert.equal(response.statusCode, 400);

  assert.equal(
    response.body.message,
    "Select a valid roster month to revalidate."
  );

  assert.equal(employeeFind.mock.callCount(), 0);
  assert.equal(availabilityUpdate.mock.callCount(), 0);

  assert.deepEqual(calls.entryFilters, []);
  assert.deepEqual(calls.gapFilters, []);
});

test("manager-selected month revalidation continues to scope both collections", async context => {
  const calls = mockRosterQueries(context);

  await revalidateAffectedRoster({
    months: ["2027-01"]
  });

  const expected = {
    month: { $in: ["2027-01"] }
  };

  assert.deepEqual(calls.entryFilters, [expected]);
  assert.deepEqual(calls.gapFilters, [expected]);
});

test("invalid or incomplete scopes are rejected before roster queries", async context => {
  const calls = mockRosterQueries(context);

  await assert.rejects(
    revalidateAffectedRoster(),
    /complete valid date range/
  );

  await assert.rejects(
    revalidateAffectedRoster({
      employeeId: "507f1f77bcf86cd799439011",
      startDate: "2099-02-10"
    }),
    /complete valid date range/
  );

  await assert.rejects(
    revalidateAffectedRoster({
      months: ["2099-13"]
    }),
    /valid roster months/
  );

  assert.deepEqual(calls.entryFilters, []);
  assert.deepEqual(calls.gapFilters, []);
});
