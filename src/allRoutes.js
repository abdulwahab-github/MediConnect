const express = require("express");
const router = express.Router();
const authRoutes = require("./routes/auth/auth");
const doctorRoutes = require("./routes/doctor/doctor");
const patientRoutes = require("./routes/patient/patient");
const chatRoutes = require("./routes/chat/chat");
const adminRoutes = require("./routes/admin/admin");
const uploadRoutes = require("./routes/upload/upload")
router.use("/auth", authRoutes);
router.use("/doctor", doctorRoutes);
router.use("/patient", patientRoutes);
router.use("/chat", chatRoutes);
router.use("/admin", adminRoutes);
router.use("/upload", uploadRoutes);

module.exports = router;
