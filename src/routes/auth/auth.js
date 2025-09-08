const express = require("express");
const {
  register,
  CodeSend,
  validateCode,
  resendCode,
  login,
  forgotPassword,
  resetPassword,
} = require("../../controllers/auth/auth");
const router = express.Router();

router.post("/register", register);
router.post("/code-send", CodeSend);
router.post("/validate-code", validateCode);
router.post("/resend-code", resendCode);
router.post("/login", login);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password", resetPassword);

module.exports = router;
