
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

// Provider registration
router.post("/provider/register", registerProvider);

// Login
router.post("/login", login);

// Get logged-in account
router.get(
    "/me",
    protect,
    authorizeRoles("provider", "customer", "admin"),
    getMyProfile
);

module.exports = router;
