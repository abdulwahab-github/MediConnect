const express = require("express");
const appointment = require("../../models/patient/appointment");
const { verifyToken } = require("../../middlewares/jwtToken");
const {
  createAppointment,
  dashboardData,
  doctorList,
  aggregateAppointments,
 
} = require("../../controllers/patient/patient");
const upload = require("../../middlewares/upload");
const router = express.Router();

router.get("/dashboard", verifyToken, dashboardData);
router.get("/doctor-list", verifyToken, doctorList);
 


router.get("/appointment/",aggregateAppointments);
router.post(
  "/appointment",
  upload.array("reports"),
  verifyToken,
  createAppointment
);

module.exports = router;
