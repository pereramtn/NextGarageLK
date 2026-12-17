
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

// Check imported functions
console.log("Admin controller:", {
    getPendingProviders: typeof getPendingProviders,
    approveProvider: typeof approveProvider,
    rejectProvider: typeof rejectProvider,
    protect: typeof protect,
    authorizeRoles: typeof authorizeRoles
});

// Admin-only routes
router.use(protect, authorizeRoles("admin"));

router.get("/providers/pending", getPendingProviders);

router.patch("/providers/:id/approve", approveProvider);

router.patch("/providers/:id/reject", rejectProvider);

module.exports = router;
