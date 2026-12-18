
const express = require("express");

const {
    sendCustomerOTP,
    verifyCustomerOTP
} = require("../controllers/customerOTPController");

const router = express.Router();

// Send customer OTP
router.post("/send", sendCustomerOTP);

// Verify customer OTP
router.post("/verify", verifyCustomerOTP);

module.exports = router;
