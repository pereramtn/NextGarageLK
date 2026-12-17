
const express = require("express");

const router = express.Router();

const {
    getPendingProviders,
    approveProvider,
    rejectProvider
} = require("../controllers/adminController");

const {
    protect,
    authorizeRoles
} = require("../middleware/authMiddleware");

// Admin-only routes
router.use(protect, authorizeRoles("admin"));

// View pending applications
router.get("/providers/pending", getPendingProviders);

// Approve provider
router.patch(
    "/providers/:id/approve",
    approveProvider
);

// Reject provider
router.patch(
    "/providers/:id/reject",
    rejectProvider
);

module.exports = router;
