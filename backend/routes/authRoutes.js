
const express = require("express");

const router = express.Router();

const {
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

// Public routes

// Provider registration
router.post("/register", authLimiter, registerProvider);

// Login - Admin and Provider
router.post("/login", authLimiter, login);

// Protected routes

// Get logged-in user's profile
router.get(
    "/profile",
    protect,
    authorizeRoles("provider", "admin"),
    getMyProfile
);

module.exports = router;
