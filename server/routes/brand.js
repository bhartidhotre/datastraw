
const express = require("express");
const router = express.Router();

const {
    createBrand,
    getBrands,
    updateBrand,
    deleteBrand
} = require("../controllers/brand");

const {
    getProcesses,
    createProcess,
    updateProcess,
    deleteProcess
} = require("../controllers/brandProcess");

// Brand APIs
router.post("/", createBrand);
router.get("/", getBrands);
router.put("/:id", updateBrand);
router.delete("/:id", deleteBrand);

// Process APIs nested under a brand
router.get("/:brandId/processes", getProcesses);
router.post("/:brandId/processes", createProcess);
router.put("/:brandId/processes/:processId", updateProcess);
router.delete("/:brandId/processes/:processId", deleteProcess);

module.exports = router;
