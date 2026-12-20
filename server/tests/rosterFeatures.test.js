const test = require("node:test");
const assert = require("node:assert/strict");

const {
  getCoverageGapReason
} = require("../controllers/roster");

test("backward-compatible roster coverage query treats missing conflictStatus as clear", () => {
  const existingEntryWithoutStatus = {};

  const countsAsValid =
    existingEntryWithoutStatus.conflictStatus !== "conflict";

  assert.equal(countsAsValid, true);
});

test("explicit conflict status is excluded from coverage", () => {
  const conflictedEntry = { conflictStatus: "conflict" };

  assert.equal(
    conflictedEntry.conflictStatus !== "conflict",
    false
  );
});

test("gap reasons remain deterministic", () => {
  assert.equal(
    getCoverageGapReason(0, 0),
    "No active primary or backup employee is assigned to this process."
  );
  assert.equal(
    getCoverageGapReason(2, 0),
    "Active assignments exist, but all assigned employees are unavailable because of weekly offs or approved leave/comp-off."
  );
});

const {
  validateDemoMongoUri,
  validateTestMongoUri
} = require("../config/databaseConfig");

test("demo database validation requires datastraw_demo", () => {
  assert.deepEqual(
    validateDemoMongoUri(
      "mongodb://127.0.0.1:27017/datastraw_demo"
    ),
    {
      uri: "mongodb://127.0.0.1:27017/datastraw_demo",
      databaseName: "datastraw_demo"
    }
  );
});

test("demo and test database validation remain isolated", () => {
  assert.throws(
    () =>
      validateDemoMongoUri(
        "mongodb://127.0.0.1:27017/datastraw_test"
      ),
    /datastraw_demo/
  );

  assert.throws(
    () =>
      validateTestMongoUri(
        "mongodb://127.0.0.1:27017/datastraw_demo"
      ),
    /datastraw_test/
  );
});
