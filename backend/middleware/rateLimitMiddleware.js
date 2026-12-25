
const { rateLimit } = require("express-rate-limit");


const generalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 200,
    standardHeaders: "draft-8",
    legacyHeaders: false,

    // Dedicated limiters protect these GET endpoints.
    skip: (req) => {
        if (req.method !== "GET") return false;

        return (
            req.path === "/customer/providers/nearby" ||
            req.path === "/customer/guest-bookings/status" ||
            req.path === "/customer/guest-bookings/tracking"
        );
    },

    message: {
        success: false,
        message: "Too many requests. Please try again later."
    }
});


const nearbySearchLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 60,
    standardHeaders: "draft-8",
    legacyHeaders: false,

    message: {
        success: false,
        message: "Too many provider searches. Please try again later."
    }
});

// GUEST BOOKING STATUS PROTECTION

const guestStatusLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 120,
    standardHeaders: "draft-8",
    legacyHeaders: false,

    message: {
        success: false,
        message: "Too many booking status requests. Please try again later."
    }
});

// GUEST LIVE TRACKING PROTECTION

const guestTrackingLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 120,
    standardHeaders: "draft-8",
    legacyHeaders: false,

    message: {
        success: false,
        message: "Too many tracking requests. Please try again later."
    }
});

// CUSTOMER BOOKING PROTECTION

const bookingLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,

    message: {
        success: false,
        message: "Too many booking requests. Please try again later."
    }
});

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,

    message: {
        success: false,
        message: "Too many authentication attempts. Please try again later."
    }
});



const otpLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: "draft-8",
    legacyHeaders: false,

    message: {
        success: false,
        message: "Too many OTP requests. Please try again later."
    }
});

// EXPORT RATE LIMITERS

module.exports = {
    generalLimiter,
    nearbySearchLimiter,
    guestStatusLimiter,
    guestTrackingLimiter,
    bookingLimiter,
    authLimiter,
    otpLimiter
};
