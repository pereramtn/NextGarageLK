
const express = require("express");

const router = express.Router();

const {
    registerCustomer,
    registerProvider,
    login,
    getMyProfile
} = require("../controllers/authController");

const {
    protect,
    authorizeRoles
} = require("../middleware/authMiddleware");

const {
    authLimiter
} = require("../middleware/rateLimitMiddleware");

// Customer registration
router.post(
    "/customer/register",
    authLimiter,
    registerCustomer
);

// Provider registration
router.post(
    "/register",
    authLimiter,
    registerProvider
);

// Admin / Customer / Provider login
router.post(
    "/login",
    authLimiter,
    login
);

// Get logged-in account profile
router.get(
    "/profile",
    protect,
    authorizeRoles("customer", "provider", "admin"),
    getMyProfile
);

module.exports = router;
