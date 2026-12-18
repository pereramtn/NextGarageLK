
const express = require("express");
const router = express.Router();

const {
    protect,
    authorizeRoles
} = require("../middleware/authMiddleware");

const {
    getProviderBookings,
    getProviderBookingDetails,
    getProviderBookingStatistics,
    acceptBooking,
    rejectBooking,
    startService,
    submitFinalPrice
} = require("../controllers/providerBookingController");

router.use(protect, authorizeRoles("provider"));

// View incoming bookings
router.get("/", getProviderBookings);

// Provider booking statistics
router.get("/statistics", getProviderBookingStatistics);

// View individual booking details
router.get("/:id", getProviderBookingDetails);

// Accept booking
router.patch("/:id/accept", acceptBooking);

// Reject booking
router.patch("/:id/reject", rejectBooking);

// Service progress
router.patch("/:id/start", startService);

router.patch("/:id/submit-price", submitFinalPrice);

module.exports = router;
