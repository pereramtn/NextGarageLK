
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
const {
    getPendingTopUps,
    approveTopUp,
    rejectTopUp
} = require("../controllers/adminWalletController");

const {
    getWalletSettings,
    updateWalletSettings
} = require("../controllers/adminWalletSettingsController");

const {
    getCommissionSummary,
    getMonthlyCommissionReport,
    getProviderCommissionReport
} = require("../controllers/adminCommissionController");

router.get("/commission/summary", getCommissionSummary);

router.get("/commission/monthly", getMonthlyCommissionReport);

router.get("/commission/providers", getProviderCommissionReport);

router.get("/wallet/settings", getWalletSettings);

router.patch("/wallet/settings", updateWalletSettings);

router.get("/wallet/top-ups", getPendingTopUps);

router.patch("/wallet/top-ups/:id/approve", approveTopUp);

router.patch("/wallet/top-ups/:id/reject", rejectTopUp);

// All routes below require Admin authentication
router.use(protect, authorizeRoles("admin"));

// Get all pending provider applications
router.get("/providers/pending", getPendingProviders);

// Approve provider
router.patch("/providers/:id/approve", approveProvider);

// Reject provider
router.patch("/providers/:id/reject", rejectProvider);

// Temporarily suspend provider
router.patch("/providers/:id/suspend", suspendProvider);

// Restore suspended provider
router.patch("/providers/:id/restore", restoreProvider);

module.exports = router;
