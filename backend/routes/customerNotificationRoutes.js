
const express = require("express");
const router = express.Router();

const {
    getCustomerNotifications,
    getCustomerUnreadCount,
    markCustomerNotificationRead,
    markAllCustomerNotificationsRead
} = require("../controllers/notificationController");

const {
    protect,
    authorizeRoles
} = require("../middleware/authMiddleware");

router.use(protect, authorizeRoles("customer"));

router.get("/", getCustomerNotifications);

router.get("/unread-count", getCustomerUnreadCount);

router.patch("/read-all", markAllCustomerNotificationsRead);

router.patch("/:id/read", markCustomerNotificationRead);

module.exports = router;
