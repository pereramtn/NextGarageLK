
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
    viewProviderDocument,
    getAllCustomers,
    getCustomerDetails,
    blockCustomer,
    unblockCustomer
} = require("../controllers/adminController");


const {
    getAdminReports,
    getReportFilterOptions
} = require("../controllers/adminReportsController");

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

// Commission Report Controllers
const {
    getCommissionSummary,
    getMonthlyCommissionReport,
    getProviderCommissionReport,
    getCommissionRecords
} = require("../controllers/adminCommissionController");

// Commission Payment Verification Controllers
const {
    getPendingCommissionPayments,
    getAdminCommissionInvoices,
    approveCommissionPayment,
    rejectCommissionPayment
} = require("../controllers/adminCommissionPaymentController");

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

// Guest Booking Controllers
const {
    getAllGuestBookings,
    getGuestBookingDetails
} = require("../controllers/adminGuestBookingController");

// Admin Booking Controllers
const {
    getAllBookings,
    getAdminBookingDetails,
    getAdminBookingStatistics
} = require("../controllers/adminBookingController");

// ========================================
// ADMIN AUTHENTICATION
// ========================================

router.use(protect, authorizeRoles("admin"));

// ========================================
// ADMIN BOOKING MANAGEMENT
// ========================================

router.get("/bookings/statistics", getAdminBookingStatistics);
router.get("/bookings", getAllBookings);
router.get("/bookings/:id", getAdminBookingDetails);

// ========================================
// ADMIN PROVIDER MANAGEMENT
// ========================================

router.get("/providers/pending", getPendingProviders);
router.get("/providers", getAllProviders);

router.get(
    "/provider-reports/statistics",
    getProviderReportStatistics
);

router.get(
    "/providers/:id/documents/:documentType",
    viewProviderDocument
);

router.get(
    "/providers/:id/documents/:documentType/:index",
    viewProviderDocument
);

router.get("/providers/:id", getProviderDetails);

router.patch("/providers/:id/approve", approveProvider);
router.patch("/providers/:id/reject", rejectProvider);
router.patch("/providers/:id/suspend", suspendProvider);
router.patch("/providers/:id/restore", restoreProvider);
router.patch("/providers/:id/block", blockProvider);
router.patch("/providers/:id/unblock", unblockProvider);

// ========================================
// ADMIN CUSTOMER MANAGEMENT
// ========================================

router.get("/customers", getAllCustomers);
router.get("/customers/:id", getCustomerDetails);
router.patch("/customers/:id/block", blockCustomer);
router.patch("/customers/:id/unblock", unblockCustomer);

// ========================================
// ADMIN REVIEW MANAGEMENT
// ========================================

router.get("/reviews", getAllReviews);
router.patch("/reviews/:id/hide", hideReview);
router.patch("/reviews/:id/restore", restoreReview);

// ========================================
// ADMIN PROVIDER REPORT MANAGEMENT
// ========================================

router.get("/provider-reports", getAllProviderReports);

router.patch(
    "/provider-reports/:id/status",
    updateProviderReportStatus
);

// ========================================
// ADMIN WALLET MANAGEMENT
// ========================================

router.get("/wallet/settings", getWalletSettings);
router.patch("/wallet/settings", updateWalletSettings);

router.get("/wallet/top-ups", getPendingTopUps);
router.patch("/wallet/top-ups/:id/approve", approveTopUp);
router.patch("/wallet/top-ups/:id/reject", rejectTopUp);

// ========================================
// ADMIN COMMISSION REPORTS
// ========================================

router.get("/commission/summary", getCommissionSummary);
router.get("/commission/monthly", getMonthlyCommissionReport);
router.get("/commission/providers", getProviderCommissionReport);
router.get("/commission/records", getCommissionRecords);

// ========================================
// ADMIN COMMISSION PAYMENT VERIFICATION
// ========================================

router.get(
    "/commission/payments/pending",
    getPendingCommissionPayments
);

router.get(
    "/commission/invoices",
    getAdminCommissionInvoices
);

router.patch(
    "/commission/payments/:paymentId/approve",
    approveCommissionPayment
);

router.patch(
    "/commission/payments/:paymentId/reject",
    rejectCommissionPayment
);


// ADMIN REPORTS
router.get("/reports", getAdminReports);
router.get("/reports/filter-options", getReportFilterOptions);
module.exports = router;


// ========================================
// ADMIN GUEST BOOKING MANAGEMENT
// ========================================

router.get("/guest-bookings", getAllGuestBookings);

router.get(
    "/guest-bookings/:id",
    getGuestBookingDetails
);