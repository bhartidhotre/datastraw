const test = require("node:test");
const assert = require("node:assert/strict");

const { getCoverageGapReason } = require("../controllers/roster");

test("reports no active assignments when none exist", () => {
  assert.equal(
    getCoverageGapReason(0, 0),
    "No active primary or backup employee is assigned to this process."
  );
});

test("reports assigned employees are unavailable when there are no eligible candidates", () => {
  assert.equal(
    getCoverageGapReason(2, 0),
    "Active assignments exist, but all assigned employees are unavailable because of weekly offs or approved leave/comp-off."
  );
});

test("reports insufficient free staff when some assigned employees are eligible", () => {
  assert.equal(
    getCoverageGapReason(3, 1),
    "Some assigned employees are eligible, but not enough are free to meet minimum staffing. Others may already be assigned to another process."
  );
});
