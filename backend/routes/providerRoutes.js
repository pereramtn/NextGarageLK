
const express = require("express");

const router = express.Router();

const {
    getProviderStatus
} = require("../controllers/providerController");

const {
    protect,
    authorizeRoles
} = require("../middleware/authMiddleware");

// Provider-only routes
router.use(protect, authorizeRoles("provider"));

// View own provider status
router.get("/status", getProviderStatus);

module.exports = router;
