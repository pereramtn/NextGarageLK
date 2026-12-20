
const express = require("express");

const router = express.Router();

const {
    getProviderStatus,
    updateAvailability,
    submitBusinessDetails
} = require("../controllers/providerController");

const {
    getMyCommissionInvoices,
    getMyCommissionInvoiceDetails,
    submitCommissionPayment
} = require("../controllers/providerCommissionController");

const {
    protect,
    authorizeRoles
} = require("../middleware/authMiddleware");

const upload = require("../middleware/uploadMiddleware");
const { paymentProofUpload } = require("../middleware/uploadMiddleware");

// All routes are accessible only to logged-in providers
router.use(protect, authorizeRoles("provider"));

// PROVIDER STATUS
router.get("/status", getProviderStatus);

// BUSINESS DETAILS AND DOCUMENTS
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

// PROVIDER AVAILABILITY
router.patch("/availability", updateAvailability);

// COMMISSION INVOICES
router.get("/commission/invoices", getMyCommissionInvoices);

router.get(
    "/commission/invoices/:invoiceId",
    getMyCommissionInvoiceDetails
);

// SUBMIT COMMISSION PAYMENT PROOF
router.post(
    "/commission/invoices/:invoiceId/payment",
    paymentProofUpload.single("paymentProof"),
    submitCommissionPayment
);

module.exports = router;
