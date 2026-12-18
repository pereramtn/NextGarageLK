
const express = require("express");
const router = express.Router();

// Authentication
const {
    protect,
    authorizeRoles
} = require("../middleware/authMiddleware");

// Controllers
const {
    getPendingProviders,
    approveProvider,
    rejectProvider,
    suspendProvider,
    restoreProvider,
    getAllProviders,
    getProviderDetails,
    blockProvider,
    unblockProvider
} = require("../controllers/adminController");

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

const {
    getAllReviews,
    hideReview,
    restoreReview
} = require("../controllers/adminReviewController");

const {
    getAllProviderReports,
    updateProviderReportStatus,
    getProviderReportStatistics
} = require("../controllers/adminProviderReportController");

// ADMIN AUTHENTICATION
// ALL ROUTES REQUIRE ADMIN ACCESS

router.use(protect, authorizeRoles("admin"));


// ADMIN PROVIDER MANAGEMENT

router.get("/providers/pending", getPendingProviders);

router.get("/providers", getAllProviders);

router.get(
    "/provider-reports/statistics",
    getProviderReportStatistics
);

router.get("/providers/:id", getProviderDetails);

router.patch("/providers/:id/approve", approveProvider);

router.patch("/providers/:id/reject", rejectProvider);

router.patch("/providers/:id/suspend", suspendProvider);

router.patch("/providers/:id/restore", restoreProvider);

router.patch("/providers/:id/block", blockProvider);

router.patch("/providers/:id/unblock", unblockProvider);


// ADMIN REVIEW MANAGEMENT

router.get("/reviews", getAllReviews);

router.patch("/reviews/:id/hide", hideReview);

router.patch("/reviews/:id/restore", restoreReview);

// ADMIN PROVIDER REPORT MANAGEMENT

router.get("/provider-reports", getAllProviderReports);

router.patch(
    "/provider-reports/:id/status",
    updateProviderReportStatus
);


// ADMIN WALLET MANAGEMENT

router.get("/wallet/settings", getWalletSettings);

router.patch("/wallet/settings", updateWalletSettings);

router.get("/wallet/top-ups", getPendingTopUps);

router.patch("/wallet/top-ups/:id/approve", approveTopUp);

router.patch("/wallet/top-ups/:id/reject", rejectTopUp);


// ADMIN COMMISSION REPORTS

router.get("/commission/summary", getCommissionSummary);

router.get("/commission/monthly", getMonthlyCommissionReport);

router.get("/commission/providers", getProviderCommissionReport);


module.exports = router;
