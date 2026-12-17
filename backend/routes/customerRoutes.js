
const express = require("express");
const router = express.Router();

const {
    searchNearbyProviders
} = require("../controllers/customerController");

const {
    createBooking,
    checkBookingStatus,
    confirmBookingPrice,
    disputeBookingPrice
} = require("../controllers/customerBookingController");

// Nearby provider search
router.get("/providers/nearby", searchNearbyProviders);

// Customer booking
router.post("/bookings", createBooking);
router.get("/bookings/status", checkBookingStatus);

// STEP 07 - Customer price confirmation
router.patch("/bookings/confirm-price", confirmBookingPrice);
router.patch("/bookings/dispute-price", disputeBookingPrice);

module.exports = router;
