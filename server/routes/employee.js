
const express = require("express");

const {
    createEmployee,
    getEmployees,
    updateEmployee,
    deleteEmployee
} = require("../controllers/employee");

const router = express.Router();

// POST /api/employees
router.post("/", createEmployee);

// GET /api/employees
router.get("/", getEmployees);

// PUT /api/employees/:id
router.put("/:id", updateEmployee);

// DELETE /api/employees/:id
router.delete("/:id", deleteEmployee);
module.exports = router;
