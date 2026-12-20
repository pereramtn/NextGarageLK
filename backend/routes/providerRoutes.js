
const express = require("express");

const router = express.Router();

const {
    getProviderStatus,
    updateAvailability,
    submitBusinessDetails
} = require("../controllers/providerController");

const {
    protect,
    authorizeRoles
} = require("../middleware/authMiddleware");

const upload = require("../middleware/uploadMiddleware");

// All routes are accessible only to logged-in providers
router.use(protect, authorizeRoles("provider"));

// Get own provider status
router.get("/status", getProviderStatus);

// Submit business details and verification documents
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

// Change provider availability
router.patch("/availability", updateAvailability);

module.exports = router;
