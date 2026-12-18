
const express = require("express");
const router = express.Router();

// Customer Controller
const {
    searchNearbyProviders
} = require("../controllers/customerController");

// Notification Controller
const {
    getCustomerBookingNotifications
} = require("../controllers/notificationController");

// Provider Report Controller
const {
    createProviderReport
} = require("../controllers/providerReportController");

// Booking Controller
const {
    createBooking,
    checkBookingStatus,
    confirmBookingPrice,
    disputeBookingPrice,
    getMyBookings,
    cancelBooking
} = require("../controllers/customerBookingController");

// Customer Authentication
const {
    customerProtect
} = require("../middleware/customerAuthMiddleware");

// Review Controller
const {
    createReview,
    getProviderReviews
} = require("../controllers/reviewController");


// ======================================
// PUBLIC CUSTOMER ROUTES
// ======================================

// Search nearby service providers
router.get(
    "/providers/nearby",
    searchNearbyProviders
);

// Create booking (guest booking)
router.post(
    "/bookings",
    createBooking
);

// Get provider reviews
router.get(
    "/providers/:providerId/reviews",
    getProviderReviews
);


// ======================================
// PROTECTED CUSTOMER ROUTES
// ======================================

// Booking history
router.get(
    "/bookings/my-bookings",
    customerProtect,
    getMyBookings
);

// Booking notifications
router.get(
    "/bookings/notifications",
    customerProtect,
    getCustomerBookingNotifications
);

// Check booking status
router.get(
    "/bookings/status",
    customerProtect,
    checkBookingStatus
);

// Confirm final price
router.patch(
    "/bookings/confirm-price",
    customerProtect,
    confirmBookingPrice
);

// Dispute final price
router.patch(
    "/bookings/dispute-price",
    customerProtect,
    disputeBookingPrice
);

// Cancel booking
router.patch(
    "/bookings/cancel",
    customerProtect,
    cancelBooking
);


// ======================================
// CUSTOMER REVIEW ROUTES
// ======================================

// Submit review
router.post(
    "/reviews",
    customerProtect,
    createReview
);


// ======================================
// CUSTOMER PROVIDER REPORT ROUTES
// ======================================

// Submit provider report
router.post(
    "/reports",
    customerProtect,
    createProviderReport
);


module.exports = router;
