
const express = require("express");

const router = express.Router();

const {
    updateAvailability,
    getProviderStatus
} = require("../controllers/providerController");

const {
    protect,
    authorizeRoles
} = require("../middleware/authMiddleware");

// Provider-only routes
router.use(protect, authorizeRoles("provider"));

// Change Active / Inactive
router.patch("/availability", updateAvailability);

// View own provider status
router.get("/status", getProviderStatus);

module.exports = router;
