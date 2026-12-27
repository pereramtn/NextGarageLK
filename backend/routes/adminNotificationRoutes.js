
const express = require("express");
const router = express.Router();

const {
    getAdminNotifications,
    getAdminUnreadCount,
    markAdminNotificationRead,
    markAllAdminNotificationsRead
} = require("../controllers/notificationController");

const {
    protect,
    authorizeRoles
} = require("../middleware/authMiddleware");

router.use(protect, authorizeRoles("admin"));

router.get("/", getAdminNotifications);

router.get("/unread-count", getAdminUnreadCount);

router.patch("/read-all", markAllAdminNotificationsRead);

router.patch("/:id/read", markAdminNotificationRead);

module.exports = router;
