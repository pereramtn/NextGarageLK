
const express = require("express");
const router = express.Router();

// Authentication middleware
const {
    protect,
    authorizeRoles
} = require("../middleware/authMiddleware");

// Image upload middleware
const {
    imageUpload,
    validateUploadedImages
} = require("../middleware/imageUploadMiddleware");

// Provider management controllers
const {
    getProviderProfile,
    updateProviderProfile,
    updateProviderLocation,
    updateProviderAvailability,
    getProviderAvailability
} = require("../controllers/providerManagementController");

// Provider image controllers
const {
    uploadProviderImages,
    deleteProfileImage,
    deleteGarageImage
} = require("../controllers/providerImageController");

// Service controllers
const {
    addService,
    getMyServices,
    updateService,
    deleteService
} = require("../controllers/serviceController");


// PROVIDER AUTHENTICATION
// All routes below require provider login

router.use(protect, authorizeRoles("provider"));


// PROVIDER PROFILE

router.get("/profile", getProviderProfile);

router.patch("/profile", updateProviderProfile);


// PROFILE AND GARAGE IMAGE MANAGEMENT

// Upload profile and garage images
router.post(
    "/images",
    imageUpload.fields([
        { name: "profileImage", maxCount: 1 },
        { name: "garageImages", maxCount: 2 }
    ]),
    validateUploadedImages,
    uploadProviderImages
);

// Delete profile image
router.delete(
    "/images/profile",
    deleteProfileImage
);

// Delete individual garage image
router.delete(
    "/images/garage/:imageName",
    deleteGarageImage
);


// GARAGE LOCATION

router.patch(
    "/location",
    updateProviderLocation
);


// PROVIDER AVAILABILITY

router.get(
    "/availability",
    getProviderAvailability
);

router.patch(
    "/availability",
    updateProviderAvailability
);


// SERVICE MANAGEMENT

// Add service
router.post(
    "/services",
    addService
);

// Get provider services
router.get(
    "/services",
    getMyServices
);

// Update service
router.patch(
    "/services/:id",
    updateService
);

// Delete service
router.delete(
    "/services/:id",
    deleteService
);

router.get(
    "/providers/:id/documents/:documentType/:index?",
    viewProviderDocument
);


module.exports = router;
