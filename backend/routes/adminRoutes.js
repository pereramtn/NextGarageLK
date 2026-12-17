
const express = require("express");

const router = express.Router();

const {
    getPendingProviders,
    approveProvider,
    rejectProvider,
    suspendProvider,
    restoreProvider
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
// Temporarily suspend provider
router.patch(
    "/providers/:id/suspend",
    suspendProvider
);

// Restore provider access
router.patch(
    "/providers/:id/restore",
    restoreProvider
);

module.exports = router;
