
const express = require("express");

const {
    sendCustomerOTP,
    verifyCustomerOTP
} = require("../controllers/customerOTPController");

const {
    otpLimiter
} = require("../middleware/rateLimitMiddleware");

const router = express.Router();

// Send customer OTP
router.post(
    "/send",
    otpLimiter,
    sendCustomerOTP
);

// Verify customer OTP
router.post(
    "/verify",
    otpLimiter,
    verifyCustomerOTP
);

module.exports = router;
