
const express = require("express");
const router = express.Router();

const {
    getProviderNotifications,
    markProviderNotificationRead
} = require("../controllers/notificationController");

const {
    protect,
    authorizeRoles
} = require("../middleware/authMiddleware");

router.use(protect, authorizeRoles("provider"));

router.get("/", getProviderNotifications);

router.patch("/:id/read", markProviderNotificationRead);

module.exports = router;
