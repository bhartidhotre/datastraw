
const express = require("express");
const router = express.Router();

const {
  getAvailability,
  updateWeeklyOffs,
  createTimeOff,
  updateTimeOffStatus,
  deleteTimeOff,
  createHoliday,
  updateHoliday,
  deleteHoliday
} = require("../controllers/availability");

router.get("/", getAvailability);

router.put("/weekly-offs/:employeeId", updateWeeklyOffs);

router.post("/time-off", createTimeOff);
router.put("/time-off/:id/status", updateTimeOffStatus);
router.delete("/time-off/:id", deleteTimeOff);

router.post("/holidays", createHoliday);
router.put("/holidays/:id", updateHoliday);
router.delete("/holidays/:id", deleteHoliday);

module.exports = router;
