const express = require("express");
const router = express.Router();
const {
  verifyDocToken,
  verifyDocAssToken,
} = require("../../middlewares/jwtToken");
const {
  doctorInfo,
  dashboardData,
  doctorProfileUpdate,
  doctorDetail,
  addAssistant,
  myAppointment,
  appointmentById,
  myPatient,
  patientById,
  payments,
  doctorPatients,
  getDoctorPatients,
  deleteDoctorPatient,
  calendarApp,
  myAppointmentByDate,
  addInstruction,
  startAppointment,
  actionAppointment,
} = require("../../controllers/doctor/doctor");
const upload = require("../../middlewares/upload");
const {
  parseFormDataNested,
} = require("../../middlewares/parseFormDataNested");

router.post(
  "/doctor-info",
  upload.fields([
    { name: "file", maxCount: 1 }, // profile image
    { name: "medical", maxCount: 1 }, // medical document
  ]),
  verifyDocAssToken,
  doctorInfo
);
router.get("/dashboard", verifyDocAssToken, dashboardData);
router.patch(
  "/doctor-profile",
  upload.single("file"),
  parseFormDataNested,
  verifyDocAssToken,
  doctorProfileUpdate
);
router.get("/myDetail", verifyDocAssToken, doctorDetail);

router.post("/add-assistant", verifyDocAssToken, addAssistant);
router.get("/calendar", verifyDocAssToken, calendarApp);
router.get(
  "/my-date-appointment/:date",
  verifyDocAssToken,
  myAppointmentByDate
);
router.get("/my-appointment", verifyDocAssToken, myAppointment);
router.get("/my-appointment/:id", verifyDocAssToken, appointmentById);
router.post("/add-instruction", verifyDocAssToken, addInstruction);
router.post("/action-appointment", verifyDocAssToken, actionAppointment);

router.get("/my-patient", verifyDocAssToken, myPatient);
router.get("/my-patient/:id", verifyDocAssToken, patientById);

router.get("/payments", verifyDocAssToken, payments);

router.post("/doctor-patients", verifyDocAssToken, doctorPatients);
router.get("/doctor-patients", verifyDocAssToken, getDoctorPatients);
router.delete("/doctor-patients/:id", verifyDocAssToken, deleteDoctorPatient);

module.exports = router;
