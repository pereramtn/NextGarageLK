
const express = require("express");
const router = express.Router();

const {
    protect,
    authorizeRoles
} = require("../middleware/authMiddleware");

const {
    getProviderProfile,
    updateProviderProfile,
    updateProviderLocation
} = require("../controllers/providerManagementController");

const {
    addService,
    getMyServices,
    updateService,
    deleteService
} = require("../controllers/serviceController");

// All routes require provider authentication
router.use(protect, authorizeRoles("provider"));

// Provider profile
router.get("/profile", getProviderProfile);
router.patch("/profile", updateProviderProfile);

// Garage location
router.patch("/location", updateProviderLocation);

// Service management
router.post("/services", addService);
router.get("/services", getMyServices);
router.patch("/services/:id", updateService);
router.delete("/services/:id", deleteService);

module.exports = router;
