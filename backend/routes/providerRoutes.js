
const express = require("express");
const router = express.Router();

// ========================================
// PROVIDER CONTROLLERS
// ========================================

const {
    getProviderStatus,
    updateAvailability,
    submitBusinessDetails
} = require("../controllers/providerController");

// ========================================
// PROVIDER SERVICE CONTROLLERS
// ========================================

const {
    addService,
    getMyServices,
    updateService,
    deleteService
} = require("../controllers/serviceController");

// ========================================
// PROVIDER COMMISSION CONTROLLERS
// ========================================

const {
    getMyCommissionInvoices,
    getMyCommissionServices,
    getMyCommissionInvoiceDetails,
    submitCommissionPayment
} = require("../controllers/providerCommissionController");

// ========================================
// PAYHERE CONTROLLERS
// ========================================

const {
    createCommissionCheckout,
    getPayHerePaymentStatus
} = require("../controllers/payhereController");

// ========================================
// REVIEW CONTROLLER
// ========================================

const {
    getMyProviderReviews
} = require("../controllers/reviewController");

// ========================================
// MIDDLEWARE
// ========================================

const {
    protect,
    authorizeRoles
} = require("../middleware/authMiddleware");

const {
    paymentProofUpload
} = require("../middleware/uploadMiddleware");

const upload = require("../middleware/uploadMiddleware");

// ========================================
// PROVIDER AUTHENTICATION
// ALL ROUTES BELOW REQUIRE PROVIDER LOGIN
// ========================================

router.use(
    protect,
    authorizeRoles("provider")
);

// ========================================
// PROVIDER REVIEWS
// ========================================

router.get(
    "/reviews",
    getMyProviderReviews
);

// ========================================
// PROVIDER STATUS
// ========================================

router.get(
    "/status",
    getProviderStatus
);

// ========================================
// BUSINESS DETAILS
// ========================================

router.post(
    "/business-details",
    upload.fields([
        { name: "nicFront", maxCount: 1 },
        { name: "nicBack", maxCount: 1 },
        { name: "businessDocument", maxCount: 1 },
        { name: "garageImages", maxCount: 3 }
    ]),
    submitBusinessDetails
);

// ========================================
// PROVIDER AVAILABILITY
// ========================================

router.patch(
    "/availability",
    updateAvailability
);

// ========================================
// MY SERVICES
// ========================================

// GET ALL MY SERVICES
router.get(
    "/services",
    getMyServices
);

// ADD NEW SERVICE
router.post(
    "/services",
    addService
);

// UPDATE SERVICE
router.patch(
    "/services/:id",
    updateService
);

// DELETE SERVICE
router.delete(
    "/services/:id",
    deleteService
);

// ========================================
// COMMISSION SERVICES
// ========================================

router.get(
    "/commission/services",
    getMyCommissionServices
);

// ========================================
// COMMISSION INVOICES
// ========================================

router.get(
    "/commission/invoices",
    getMyCommissionInvoices
);

// ========================================
// SINGLE INVOICE DETAILS
// ========================================

router.get(
    "/commission/invoices/:invoiceId",
    getMyCommissionInvoiceDetails
);

// ========================================
// BANK TRANSFER PAYMENT
// ========================================

router.post(
    "/commission/invoices/:invoiceId/payment",
    paymentProofUpload.single("paymentProof"),
    submitCommissionPayment
);

// ========================================
// PAYHERE CHECKOUT
// ========================================

router.post(
    "/commission/invoices/:invoiceId/payhere",
    createCommissionCheckout
);

// ========================================
// PAYHERE PAYMENT STATUS
// ========================================

router.get(
    "/commission/payments/:paymentId/status",
    getPayHerePaymentStatus
);

// ========================================
// EXPORT ROUTER
// ========================================

module.exports = router;
