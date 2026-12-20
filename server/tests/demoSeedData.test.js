const test = require("node:test");
const assert = require("node:assert/strict");

const { buildSeedData } = require("../scripts/demoSeedData");

test("demo fixture contains fictional workforce, operations and roster coverage", () => {
  const { documents } = buildSeedData();
  const employeeIds = new Set(
    documents.Employee.map(employee => String(employee._id))
  );
  const processIds = new Set(
    documents.BrandProcess.map(process => String(process._id))
  );

  assert.ok(documents.Employee.length >= 30);
  assert.ok(documents.Pod.length > 1);
  assert.ok(documents.Brand.length > 1);
  assert.ok(documents.BrandProcess.length > 1);
  assert.ok(documents.EmployeeAssignment.length > 0);
  assert.ok(documents.EmployeeAvailability.length > 0);
  assert.ok(documents.EmployeeTimeOff.length > 0);
  assert.ok(documents.CompanyHoliday.length > 0);
  assert.ok(documents.RosterEntry.length > 0);
  assert.ok(documents.RosterGap.length > 0);

  for (const entry of documents.RosterEntry) {
    assert.equal(entry.month, "2099-02");
    assert.ok(employeeIds.has(String(entry.employeeId)));
    assert.ok(processIds.has(String(entry.brandProcessId)));
  }

  for (const gap of documents.RosterGap) {
    assert.equal(gap.month, "2099-02");
    assert.equal(
      gap.requiredStaff,
      gap.assignedStaff + gap.missingStaff
    );
    assert.ok(processIds.has(String(gap.brandProcessId)));
  }
});
