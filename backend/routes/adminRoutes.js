
const express = require("express");
const router = express.Router();

// Authentication
const {
    protect,
    authorizeRoles
} = require("../middleware/authMiddleware");

// Admin Controllers
const {
    getPendingProviders,
    approveProvider,
    rejectProvider,
    suspendProvider,
    restoreProvider,
    getAllProviders,
    getProviderDetails,
    blockProvider,
    unblockProvider,
    viewProviderDocument
} = require("../controllers/adminController");

// Wallet Controllers
const {
    getPendingTopUps,
    approveTopUp,
    rejectTopUp
} = require("../controllers/adminWalletController");

// Wallet Settings Controllers
const {
    getWalletSettings,
    updateWalletSettings
} = require("../controllers/adminWalletSettingsController");

// Commission Controllers
const {
    getCommissionSummary,
    getMonthlyCommissionReport,
    getProviderCommissionReport
} = require("../controllers/adminCommissionController");

// Review Controllers
const {
    getAllReviews,
    hideReview,
    restoreReview
} = require("../controllers/adminReviewController");

// Provider Report Controllers
const {
    getAllProviderReports,
    updateProviderReportStatus,
    getProviderReportStatistics
} = require("../controllers/adminProviderReportController");

// ADMIN AUTHENTICATION
// All routes below require Admin authentication.
router.use(protect, authorizeRoles("admin"));


// ========================================
// ADMIN PROVIDER MANAGEMENT
// ========================================

// Pending providers
router.get("/providers/pending", getPendingProviders);

// All providers
router.get("/providers", getAllProviders);

// Provider report statistics
router.get(
    "/provider-reports/statistics",
    getProviderReportStatistics
);

// Secure provider document preview
router.get(
    "/providers/:id/documents/:documentType/:index?",
    viewProviderDocument
);

// Provider details
router.get("/providers/:id", getProviderDetails);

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

// Suspend provider
router.patch(
    "/providers/:id/suspend",
    suspendProvider
);

// Restore provider
router.patch(
    "/providers/:id/restore",
    restoreProvider
);

// Block provider
router.patch(
    "/providers/:id/block",
    blockProvider
);

// Unblock provider
router.patch(
    "/providers/:id/unblock",
    unblockProvider
);


// ========================================
// ADMIN REVIEW MANAGEMENT
// ========================================

router.get("/reviews", getAllReviews);

router.patch("/reviews/:id/hide", hideReview);

router.patch("/reviews/:id/restore", restoreReview);


// ========================================
// ADMIN PROVIDER REPORT MANAGEMENT
// ========================================

router.get(
    "/provider-reports",
    getAllProviderReports
);

router.patch(
    "/provider-reports/:id/status",
    updateProviderReportStatus
);


// ========================================
// ADMIN WALLET MANAGEMENT
// ========================================

router.get(
    "/wallet/settings",
    getWalletSettings
);

router.patch(
    "/wallet/settings",
    updateWalletSettings
);

router.get(
    "/wallet/top-ups",
    getPendingTopUps
);

router.patch(
    "/wallet/top-ups/:id/approve",
    approveTopUp
);

router.patch(
    "/wallet/top-ups/:id/reject",
    rejectTopUp
);


// ========================================
// ADMIN COMMISSION REPORTS
// ========================================

router.get(
    "/commission/summary",
    getCommissionSummary
);

router.get(
    "/commission/monthly",
    getMonthlyCommissionReport
);

router.get(
    "/commission/providers",
    getProviderCommissionReport
);


module.exports = router;
