
const express = require("express");
const router = express.Router();

const {
  getRoster,
  generateRoster,
  reassignEmployee,
  addEmployeeToGap,
  revalidateRoster
} = require("../controllers/roster");

router.get("/", getRoster);
router.post("/generate", generateRoster);
router.put("/entries/:id/reassign", reassignEmployee);
router.post("/gaps/:gapId/add-employee", addEmployeeToGap);
router.post("/:month/revalidate", revalidateRoster);

module.exports = router;
