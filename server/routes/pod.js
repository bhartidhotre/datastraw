
const express = require("express");

const {
  createPod,
  getPods,
  updatePod,
  deletePod
} = require("../controllers/pod");

const router = express.Router();

router.post("/", createPod);
router.get("/", getPods);
router.put("/:id", updatePod);
router.delete("/:id", deletePod);

module.exports = router;
