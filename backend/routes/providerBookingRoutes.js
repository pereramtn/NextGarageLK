
const express = require("express");
const router = express.Router();

// =========================================
// MIDDLEWARE
// =========================================

const {
    protect,
    authorizeRoles
} = require("../middleware/authMiddleware");

const {
    receiptUpload
} = require("../middleware/uploadMiddleware");

// =========================================
// CONTROLLERS
// =========================================

const {
    getProviderBookings,
    getProviderBookingDetails,
    getProviderBookingStatistics,
    acceptBooking,
    rejectBooking,
    startService,
    updateEmployeeLocation,
    finishService,
    submitFinalPrice
} = require("../controllers/providerBookingController");

// =========================================
// PROVIDER AUTHENTICATION
// =========================================

router.use(
    protect,
    authorizeRoles("provider")
);

// =========================================
// VIEW BOOKINGS
// =========================================

// View incoming bookings
router.get(
    "/",
    getProviderBookings
);

// Provider booking statistics
router.get(
    "/statistics",
    getProviderBookingStatistics
);

// View individual booking details
router.get(
    "/:id",
    getProviderBookingDetails
);

// =========================================
// BOOKING ACTIONS
// =========================================

// Accept booking and assign employee
router.patch(
    "/:id/accept",
    acceptBooking
);

// Reject booking
router.patch(
    "/:id/reject",
    rejectBooking
);

// =========================================
// SERVICE TRACKING
// =========================================

// Start service and activate employee tracking
router.patch(
    "/:id/start",
    startService
);

// Update employee live GPS location
router.patch(
    "/:id/tracking",
    updateEmployeeLocation
);

// Finish service and stop GPS tracking
router.patch(
    "/:id/finish",
    finishService
);

// =========================================
// FINAL BILL SUBMISSION
// =========================================

// Upload receipt and submit final bill
router.patch(
    "/:id/submit-price",
    receiptUpload.single("receipt"),
    submitFinalPrice
);

// =========================================
// EXPORT ROUTER
// =========================================

module.exports = router;
