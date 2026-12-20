const test = require("node:test");
const assert = require("node:assert/strict");

const Employee = require("../models/Employee");
const Pod = require("../models/Pod");
const Brand = require("../models/Brand");
const BrandProcess = require("../models/BrandProcess");
const EmployeeAssignment = require("../models/EmployeeAssignment");
const EmployeeAvailability = require("../models/EmployeeAvailability");
const EmployeeTimeOff = require("../models/EmployeeTimeOff");
const RosterEntry = require("../models/RosterEntry");
const RosterGap = require("../models/RosterGap");
const { deleteEmployee } = require("../controllers/employee");
const { deleteBrand } = require("../controllers/brand");
const { deleteProcess } = require("../controllers/brandProcess");
const {
  deleteAssignment
} = require("../controllers/employeeAssignment");

const createResponse = () => ({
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
});

test("employee with related records cannot be physically deleted", async context => {
  context.mock.method(EmployeeAssignment, "countDocuments", async () => 1);
  context.mock.method(EmployeeAvailability, "countDocuments", async () => 0);
  context.mock.method(EmployeeTimeOff, "countDocuments", async () => 0);
  context.mock.method(RosterEntry, "countDocuments", async () => 0);
  context.mock.method(Pod, "countDocuments", async () => 0);
  const deleteById = context.mock.method(
    Employee,
    "findByIdAndDelete",
    async () => null
  );
  const response = createResponse();

  await deleteEmployee({ params: { id: "employee-id" } }, response);

  assert.equal(response.statusCode, 409);
  assert.equal(deleteById.mock.callCount(), 0);
});

test("brand with assignment history cannot cascade-delete its processes", async context => {
  const brand = {
    _id: "brand-id",
    deleteOne: async () => {
      throw new Error("Brand must not be deleted.");
    }
  };
  context.mock.method(Brand, "findById", async () => brand);
  context.mock.method(
    EmployeeAssignment,
    "countDocuments",
    async () => 1
  );
  context.mock.method(RosterEntry, "countDocuments", async () => 0);
  context.mock.method(RosterGap, "countDocuments", async () => 0);
  const deleteProcesses = context.mock.method(
    BrandProcess,
    "deleteMany",
    async () => ({ deletedCount: 0 })
  );
  const response = createResponse();

  await deleteBrand({ params: { id: "brand-id" } }, response);

  assert.equal(response.statusCode, 409);
  assert.equal(deleteProcesses.mock.callCount(), 0);
});

test("process with roster history cannot be deleted", async context => {
  context.mock.method(
    EmployeeAssignment,
    "countDocuments",
    async () => 0
  );
  context.mock.method(RosterEntry, "countDocuments", async () => 1);
  context.mock.method(RosterGap, "countDocuments", async () => 0);
  const deleteProcessRecord = context.mock.method(
    BrandProcess,
    "findOneAndDelete",
    async () => null
  );
  const response = createResponse();

  await deleteProcess(
    {
      params: {
        brandId: "507f1f77bcf86cd799439011",
        processId: "507f1f77bcf86cd799439012"
      }
    },
    response
  );

  assert.equal(response.statusCode, 409);
  assert.equal(deleteProcessRecord.mock.callCount(), 0);
});

test("assignment referenced by roster entries cannot be deleted", async context => {
  context.mock.method(EmployeeAssignment, "findById", async () => ({
    employeeId: "employee-id",
    brandProcessId: "process-id"
  }));
  context.mock.method(RosterEntry, "countDocuments", async () => 1);
  const deleteAssignmentRecord = context.mock.method(
    EmployeeAssignment,
    "findByIdAndDelete",
    async () => null
  );
  const response = createResponse();

  await deleteAssignment({ params: { id: "assignment-id" } }, response);

  assert.equal(response.statusCode, 409);
  assert.equal(deleteAssignmentRecord.mock.callCount(), 0);
});
