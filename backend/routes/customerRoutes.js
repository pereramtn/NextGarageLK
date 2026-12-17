
const express = require("express");
const router = express.Router();

const {
    searchNearbyProviders
} = require("../controllers/customerController");

const {
    createBooking,
    checkBookingStatus
} = require("../controllers/customerBookingController");

// Public customer booking routes
router.post("/bookings", createBooking);

router.get("/bookings/status", checkBookingStatus);

// Public customer search - no login required
router.get("/providers/nearby", searchNearbyProviders);

module.exports = router;
