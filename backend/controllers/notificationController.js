
const mongoose = require("mongoose");

const Notification = require("../models/Notification");
const Booking = require("../models/Booking");
const User = require("../models/User");

const notificationFields =
    "title message type booking isRead readAt createdAt";

const MAX_NOTIFICATIONS = 50;

// ========================================
// COMMON HELPERS
// ========================================

// Customer JWT ID = phone number
// Admin JWT ID = MongoDB User _id
const getAuthenticatedUser = async (req, role) => {
    const userId = req.user?.id;

    if (
        typeof userId !== "string" ||
        !userId.trim()
    ) {
        return null;
    }

    // CUSTOMER ACCOUNT
    if (role === "customer") {
        return User.findOne({
            phone: userId.trim(),
            role: "customer"
        })
            .select("_id phone role")
            .lean();
    }

    // ADMIN ACCOUNT
    if (role === "admin") {
        if (!mongoose.isValidObjectId(userId)) {
            return null;
        }

        return User.findOne({
            _id: userId,
            role: "admin"
        })
            .select("_id phone role")
            .lean();
    }

    return null;
};

// Get latest notifications
const getNotifications = async (filter) => {
    return Notification.find(filter)
        .select(notificationFields)
        .populate("booking", "bookingNumber status")
        .sort({ createdAt: -1, _id: -1 })
        .limit(MAX_NOTIFICATIONS)
        .lean();
};

// ========================================
// PROVIDER NOTIFICATIONS
// EXISTING FUNCTIONALITY PRESERVED
// ========================================

const getProviderNotifications = async (req, res) => {
    try {
        const providerId = req.user?.id;

        if (!mongoose.isValidObjectId(providerId)) {
            return res.status(401).json({
                success: false,
                message: "Invalid provider account."
            });
        }

        const filter = {
            recipientRole: "provider",
            recipientId: providerId
        };

        const [notifications, unreadCount] = await Promise.all([
            getNotifications(filter),

            Notification.countDocuments({
                ...filter,
                isRead: false
            })
        ]);

        return res.status(200).json({
            success: true,
            unreadCount,
            count: notifications.length,
            notifications
        });

    } catch (error) {
        console.error(
            "Get provider notifications error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve notifications."
        });
    }
};

const markProviderNotificationRead = async (req, res) => {
    return markNotificationRead(
        req,
        res,
        "provider",
        req.user?.id
    );
};

// ========================================
// ADMIN NOTIFICATIONS
// ========================================

// GET ALL ADMIN NOTIFICATIONS
const getAdminNotifications = async (req, res) => {
    try {
        const admin = await getAuthenticatedUser(req, "admin");

        if (!admin) {
            return res.status(401).json({
                success: false,
                message: "Invalid admin account."
            });
        }

        const filter = {
            recipientRole: "admin",
            recipientId: admin._id
        };

        const [notifications, unreadCount] = await Promise.all([
            getNotifications(filter),

            Notification.countDocuments({
                ...filter,
                isRead: false
            })
        ]);

        return res.status(200).json({
            success: true,
            unreadCount,
            count: notifications.length,
            notifications
        });

    } catch (error) {
        console.error(
            "Get admin notifications error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve admin notifications."
        });
    }
};

// GET ADMIN UNREAD COUNT
const getAdminUnreadCount = async (req, res) => {
    try {
        const admin = await getAuthenticatedUser(req, "admin");

        if (!admin) {
            return res.status(401).json({
                success: false,
                message: "Invalid admin account."
            });
        }

        const unreadCount = await Notification.countDocuments({
            recipientRole: "admin",
            recipientId: admin._id,
            isRead: false
        });

        return res.status(200).json({
            success: true,
            unreadCount
        });

    } catch (error) {
        console.error(
            "Admin unread count error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve unread count."
        });
    }
};

// MARK ONE ADMIN NOTIFICATION AS READ
const markAdminNotificationRead = async (req, res) => {
    try {
        const admin = await getAuthenticatedUser(req, "admin");

        if (!admin) {
            return res.status(401).json({
                success: false,
                message: "Invalid admin account."
            });
        }

        return await markNotificationRead(
            req,
            res,
            "admin",
            admin._id
        );

    } catch (error) {
        console.error(
            "Mark admin notification read error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Unable to update notification."
        });
    }
};

// MARK ALL ADMIN NOTIFICATIONS AS READ
const markAllAdminNotificationsRead = async (req, res) => {
    try {
        const admin = await getAuthenticatedUser(req, "admin");

        if (!admin) {
            return res.status(401).json({
                success: false,
                message: "Invalid admin account."
            });
        }

        const result = await Notification.updateMany(
            {
                recipientRole: "admin",
                recipientId: admin._id,
                isRead: false
            },
            {
                $set: {
                    isRead: true,
                    readAt: new Date()
                }
            }
        );

        return res.status(200).json({
            success: true,
            message: "All notifications marked as read.",
            modifiedCount: result.modifiedCount
        });

    } catch (error) {
        console.error(
            "Mark all admin notifications error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Unable to update notifications."
        });
    }
};

// ========================================
// CUSTOMER NOTIFICATIONS
// ========================================

// GET ALL CUSTOMER NOTIFICATIONS
const getCustomerNotifications = async (req, res) => {
    try {
        const customer = await getAuthenticatedUser(
            req,
            "customer"
        );

        if (!customer || !customer.phone) {
            return res.status(401).json({
                success: false,
                message: "Invalid customer account."
            });
        }

        const filter = {
            recipientRole: "customer",
            customerPhone: customer.phone.trim()
        };

        const [notifications, unreadCount] = await Promise.all([
            getNotifications(filter),

            Notification.countDocuments({
                ...filter,
                isRead: false
            })
        ]);

        return res.status(200).json({
            success: true,
            unreadCount,
            count: notifications.length,
            notifications
        });

    } catch (error) {
        console.error(
            "Get customer notifications error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve notifications."
        });
    }
};

// GET CUSTOMER UNREAD COUNT
const getCustomerUnreadCount = async (req, res) => {
    try {
        const customer = await getAuthenticatedUser(
            req,
            "customer"
        );

        if (!customer || !customer.phone) {
            return res.status(401).json({
                success: false,
                message: "Invalid customer account."
            });
        }

        const unreadCount = await Notification.countDocuments({
            recipientRole: "customer",
            customerPhone: customer.phone.trim(),
            isRead: false
        });

        return res.status(200).json({
            success: true,
            unreadCount
        });

    } catch (error) {
        console.error(
            "Customer unread count error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve unread count."
        });
    }
};

// MARK ONE CUSTOMER NOTIFICATION AS READ
const markCustomerNotificationRead = async (req, res) => {
    try {
        const customer = await getAuthenticatedUser(
            req,
            "customer"
        );

        if (!customer || !customer.phone) {
            return res.status(401).json({
                success: false,
                message: "Invalid customer account."
            });
        }

        return await markNotificationRead(
            req,
            res,
            "customer",
            customer.phone.trim()
        );

    } catch (error) {
        console.error(
            "Mark customer notification read error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Unable to update notification."
        });
    }
};

// MARK ALL CUSTOMER NOTIFICATIONS AS READ
const markAllCustomerNotificationsRead = async (req, res) => {
    try {
        const customer = await getAuthenticatedUser(
            req,
            "customer"
        );

        if (!customer || !customer.phone) {
            return res.status(401).json({
                success: false,
                message: "Invalid customer account."
            });
        }

        const result = await Notification.updateMany(
            {
                recipientRole: "customer",
                customerPhone: customer.phone.trim(),
                isRead: false
            },
            {
                $set: {
                    isRead: true,
                    readAt: new Date()
                }
            }
        );

        return res.status(200).json({
            success: true,
            message: "All notifications marked as read.",
            modifiedCount: result.modifiedCount
        });

    } catch (error) {
        console.error(
            "Mark all customer notifications error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Unable to update notifications."
        });
    }
};

// ========================================
// COMMON MARK AS READ
// ========================================

const markNotificationRead = async (
    req,
    res,
    role,
    recipient
) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid notification ID."
            });
        }

        if (!recipient) {
            return res.status(401).json({
                success: false,
                message: "Invalid notification recipient."
            });
        }

        const filter = {
            _id: id,
            recipientRole: role,
            ...(role === "customer"
                ? { customerPhone: recipient }
                : { recipientId: recipient })
        };

        // First try to mark an unread notification.
        const updatedNotification =
            await Notification.findOneAndUpdate(
                {
                    ...filter,
                    isRead: false
                },
                {
                    $set: {
                        isRead: true,
                        readAt: new Date()
                    }
                },
                {
                    new: true,
                    runValidators: true
                }
            )
                .select(notificationFields)
                .lean();

        if (updatedNotification) {
            return res.status(200).json({
                success: true,
                message: "Notification marked as read.",
                notification: updatedNotification
            });
        }

        // If it was not updated, check whether it already exists
        // and belongs to the authenticated recipient.
        const existingNotification = await Notification.findOne(
            filter
        )
            .select(notificationFields)
            .lean();

        if (!existingNotification) {
            return res.status(404).json({
                success: false,
                message: "Notification not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Notification is already marked as read.",
            notification: existingNotification
        });

    } catch (error) {
        console.error(
            "Mark notification read error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Unable to update notification."
        });
    }
};

// ========================================
// CUSTOMER BOOKING-SPECIFIC NOTIFICATIONS
// BACKWARD COMPATIBILITY
// ========================================

const getCustomerBookingNotifications = async (req, res) => {
    try {
        const customer = await getAuthenticatedUser(
            req,
            "customer"
        );

        if (!customer || !customer.phone) {
            return res.status(401).json({
                success: false,
                message: "Invalid customer account."
            });
        }

        const { bookingNumber } = req.query;

        if (
            typeof bookingNumber !== "string" ||
            !bookingNumber.trim() ||
            bookingNumber.trim().length > 50
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid booking number."
            });
        }

        const normalizedBookingNumber =
            bookingNumber.trim().toUpperCase();

        const customerPhone = customer.phone.trim();

        // Confirm booking belongs to authenticated customer.
        const booking = await Booking.findOne({
            bookingNumber: normalizedBookingNumber,
            customerPhone
        })
            .select("_id bookingNumber")
            .lean();

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "Booking not found."
            });
        }

        const notifications = await getNotifications({
            recipientRole: "customer",
            customerPhone,
            booking: booking._id
        });

        return res.status(200).json({
            success: true,
            bookingNumber: booking.bookingNumber,
            count: notifications.length,
            notifications
        });

    } catch (error) {
        console.error(
            "Get customer booking notifications error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve customer notifications."
        });
    }
};

// ========================================
// EXPORT
// ========================================

module.exports = {
    // Provider
    getProviderNotifications,
    markProviderNotificationRead,

    // Admin
    getAdminNotifications,
    getAdminUnreadCount,
    markAdminNotificationRead,
    markAllAdminNotificationsRead,

    // Customer
    getCustomerNotifications,
    getCustomerUnreadCount,
    markCustomerNotificationRead,
    markAllCustomerNotificationsRead,

    // Existing booking-specific API
    getCustomerBookingNotifications
};
