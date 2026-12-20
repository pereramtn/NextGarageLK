
const express = require("express");

const router = express.Router();

const {
    uploadDocuments
} = require("../controllers/verificationController");

const {
    protect,
    authorizeRoles
} = require("../middleware/authMiddleware");

const upload = require("../middleware/uploadMiddleware");

// Provider document upload
router.post(
    "/documents",
    protect,
    authorizeRoles("provider"),
    upload.fields([
        { name: "nicFront", maxCount: 1 },
        { name: "nicBack", maxCount: 1 },
        { name: "garagePhoto", maxCount: 1 },
        { name: "businessDocument", maxCount: 1 }
    ]),
    uploadDocuments
);

module.exports = router;
