
const express = require("express");
const router = express.Router();

const {
    protect,
    authorizeRoles
} = require("../middleware/authMiddleware");

const imageUpload = require("../middleware/imageUploadMiddleware");

const {
    getProviderProfile,
    updateProviderProfile,
    updateProviderLocation,
    updateProviderAvailability,
    getProviderAvailability
} = require("../controllers/providerManagementController");

const {
    uploadProviderImages,
    deleteProfileImage,
    deleteGarageImage
} = require("../controllers/providerImageController");

const {
    addService,
    getMyServices,
    updateService,
    deleteService
} = require("../controllers/serviceController");

// Delete provider profile image
router.delete("/images/profile", deleteProfileImage);

// Delete a garage image
router.delete("/images/garage/:imageName", deleteGarageImage);

// All routes require provider authentication
router.use(protect, authorizeRoles("provider"));

// Provider profile
router.get("/profile", getProviderProfile);
router.patch("/profile", updateProviderProfile);

// Provider profile and garage images
router.post(
    "/images",
    imageUpload.fields([
        { name: "profileImage", maxCount: 1 },
        { name: "garageImages", maxCount: 2 }
    ]),
    uploadProviderImages
);

// Garage location
router.patch("/location", updateProviderLocation);

// Provider availability
router.get("/availability", getProviderAvailability);
router.patch("/availability", updateProviderAvailability);

// Service management
router.post("/services", addService);
router.get("/services", getMyServices);
router.patch("/services/:id", updateService);
router.delete("/services/:id", deleteService);

module.exports = router;
