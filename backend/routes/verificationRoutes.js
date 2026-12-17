
const express = require("express");

const router = express.Router();

const {
    sendOTP,
    verifyOTP,
    uploadDocuments
} = require("../controllers/verificationController");

const { protect, authorizeRoles } =
    require("../middleware/authMiddleware");

const upload = require("../middleware/uploadMiddleware");

// Request OTP
router.post("/send-otp", sendOTP);

// Verify OTP
router.post("/verify-otp", verifyOTP);

// Upload documents
router.post(
    "/documents",
    protect,
    authorizeRoles("provider"),
    upload.fields([
        { name: "nicFront", maxCount: 1 },
        { name: "nicBack", maxCount: 1 },
        { name: "garagePhoto", maxCount: 1 },
        { name: "businessDocument", maxCount: 1 }
    ]),
    uploadDocuments
);

module.exports = router;
