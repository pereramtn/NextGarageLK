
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

// Public routes

// Provider registration
router.post("/register", registerProvider);

// Login - Admin and Provider
router.post("/login", login);

// Protected routes

// Get logged-in user's profile
router.get(
    "/profile",
    protect,
    authorizeRoles("provider", "admin"),
    getMyProfile
);

module.exports = router;
