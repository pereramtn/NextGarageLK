
const express = require("express");
const router = express.Router();

const {
    protect,
    authorizeRoles
} = require("../middleware/authMiddleware");

const {
    getProviderBookings,
    acceptBooking,
    rejectBooking
} = require("../controllers/providerBookingController");

router.use(protect, authorizeRoles("provider"));

// View incoming bookings
router.get("/", getProviderBookings);

// Accept booking
router.patch("/:id/accept", acceptBooking);

// Reject booking
router.patch("/:id/reject", rejectBooking);

module.exports = router;
