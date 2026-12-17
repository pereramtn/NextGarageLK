
const express = require("express");
const router = express.Router();

const {
    protect,
    authorizeRoles
} = require("../middleware/authMiddleware");

const {
     getProviderBookings,
    acceptBooking,
    rejectBooking,
    startService,
    submitFinalPrice
} = require("../controllers/providerBookingController");

router.use(protect, authorizeRoles("provider"));

// View incoming bookings
router.get("/", getProviderBookings);

// Accept booking
router.patch("/:id/accept", acceptBooking);

// Reject booking
router.patch("/:id/reject", rejectBooking);

// STEP 07 - Service progress
router.patch("/:id/start", startService);

router.patch("/:id/submit-price", submitFinalPrice);

module.exports = router;
