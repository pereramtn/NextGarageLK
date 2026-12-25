
const express = require("express");
const router = express.Router();

// ======================================
// CUSTOMER CONTROLLER
// ======================================

const {
    searchNearbyProviders
} = require("../controllers/customerController");

// ======================================
// NOTIFICATION CONTROLLER
// ======================================

const {
    getCustomerBookingNotifications
} = require("../controllers/notificationController");

// ======================================
// PROVIDER REPORT CONTROLLER
// ======================================

const {
    createProviderReport
} = require("../controllers/providerReportController");

// ======================================
// CUSTOMER BOOKING CONTROLLER
// ======================================

const {
    createBooking,
    getGuestBookingStatus,
    getGuestBookingTracking,
    confirmGuestBookingPrice,
    disputeGuestBookingPrice,
    cancelGuestBooking,

    checkBookingStatus,
    confirmBookingPrice,
    disputeBookingPrice,
    getMyBookings,
    getCustomerBookingTracking,
    cancelBooking
} = require("../controllers/customerBookingController");

// ======================================
// CUSTOMER AUTHENTICATION
// ======================================

const {
    customerProtect
} = require("../middleware/customerAuthMiddleware");

// ======================================
// RATE LIMITER
// ======================================

const {
    bookingLimiter,
    nearbySearchLimiter,
    guestStatusLimiter,
    guestTrackingLimiter
} = require("../middleware/rateLimitMiddleware");

// ======================================
// REVIEW CONTROLLER
// ======================================

const {
    createReview,
    getProviderReviews,
    getMyCustomerReviews
} = require("../controllers/reviewController");

// ======================================
// CHECK ROUTE HANDLERS
// ======================================

console.log("CUSTOMER ROUTE HANDLERS:", {
    searchNearbyProviders: typeof searchNearbyProviders,
    getCustomerBookingNotifications: typeof getCustomerBookingNotifications,
    createProviderReport: typeof createProviderReport,

    createBooking: typeof createBooking,
    getGuestBookingStatus: typeof getGuestBookingStatus,
    getGuestBookingTracking: typeof getGuestBookingTracking,
    confirmGuestBookingPrice: typeof confirmGuestBookingPrice,
    disputeGuestBookingPrice: typeof disputeGuestBookingPrice,
    cancelGuestBooking: typeof cancelGuestBooking,

    checkBookingStatus: typeof checkBookingStatus,
    confirmBookingPrice: typeof confirmBookingPrice,
    disputeBookingPrice: typeof disputeBookingPrice,
    getMyBookings: typeof getMyBookings,
    getCustomerBookingTracking: typeof getCustomerBookingTracking,
    cancelBooking: typeof cancelBooking,

    customerProtect: typeof customerProtect,
    bookingLimiter: typeof bookingLimiter,
    nearbySearchLimiter: typeof nearbySearchLimiter,
    guestStatusLimiter: typeof guestStatusLimiter,
    guestTrackingLimiter: typeof guestTrackingLimiter,

    createReview: typeof createReview,
    getProviderReviews: typeof getProviderReviews,
    getMyCustomerReviews: typeof getMyCustomerReviews
});

// ======================================
// PUBLIC CUSTOMER ROUTES
// ======================================

// Search nearby service providers

router.get(
    "/providers/nearby",
    nearbySearchLimiter,
    searchNearbyProviders
);

// Get provider reviews

router.get(
    "/providers/:providerId/reviews",
    getProviderReviews
);

// ======================================
// PUBLIC GUEST BOOKING ROUTES
// NO CUSTOMER LOGIN REQUIRED
// GUEST TOKEN AUTHENTICATION
// ======================================

// Create guest booking

router.post(
    "/bookings",
    bookingLimiter,
    createBooking
);

// Get guest booking status

router.get(
    "/guest-bookings/status",
    guestStatusLimiter,
    getGuestBookingStatus
);

// Get guest live tracking
// IMPORTANT: Register this route only once.

router.get(
    "/guest-bookings/tracking",
    guestTrackingLimiter,
    getGuestBookingTracking
);

// Confirm guest final bill

router.patch(
    "/guest-bookings/confirm-price",
    confirmGuestBookingPrice
);

// Dispute guest final bill

router.patch(
    "/guest-bookings/dispute-price",
    disputeGuestBookingPrice
);

// Cancel guest booking

router.patch(
    "/guest-bookings/cancel",
    cancelGuestBooking
);

// ======================================
// REGISTERED CUSTOMER BOOKING ROUTES
// CUSTOMER AUTHENTICATION REQUIRED
// ======================================

// Get customer booking history

router.get(
    "/bookings/my-bookings",
    customerProtect,
    getMyBookings
);

// Check individual booking status

router.get(
    "/bookings/status",
    customerProtect,
    checkBookingStatus
);

// Get customer booking live tracking

router.get(
    "/bookings/tracking",
    customerProtect,
    getCustomerBookingTracking
);

// ======================================
// REGISTERED CUSTOMER FINAL BILL ROUTES
// ======================================

// Confirm provider's final bill

router.patch(
    "/bookings/confirm-price",
    customerProtect,
    confirmBookingPrice
);

// Dispute provider's final bill

router.patch(
    "/bookings/dispute-price",
    customerProtect,
    disputeBookingPrice
);

// ======================================
// REGISTERED CUSTOMER CANCEL BOOKING
// ======================================

router.patch(
    "/bookings/cancel",
    customerProtect,
    cancelBooking
);

// ======================================
// CUSTOMER NOTIFICATIONS
// ======================================

router.get(
    "/bookings/notifications",
    customerProtect,
    getCustomerBookingNotifications
);

// ======================================
// CUSTOMER REVIEW ROUTES
// ======================================

router.post(
    "/reviews",
    customerProtect,
    createReview
);

router.get(
    "/reviews/my",
    customerProtect,
    getMyCustomerReviews
);

// ======================================
// CUSTOMER PROVIDER REPORT ROUTES
// ======================================

router.post(
    "/reports",
    customerProtect,
    createProviderReport
);

// ======================================
// EXPORT ROUTER
// ======================================

module.exports = router;
