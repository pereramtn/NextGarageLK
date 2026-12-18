
const mongoose = require("mongoose");

const Notification = require("../models/Notification");
const Booking = require("../models/Booking");


// SAFE NOTIFICATION RESPONSE FIELDS
const notificationFields =
    "title message type booking isRead readAt createdAt";


// PROVIDER VIEWS THEIR NOTIFICATIONS
const getProviderNotifications = async (req, res) => {
    try {
        const providerId = req.user.id;

        if (!mongoose.isValidObjectId(providerId)) {
            return res.status(401).json({
                success: false,
                message: "Invalid provider account."
            });
        }

        const notificationFilter = {
            recipientRole: "provider",
            recipientId: providerId
        };

        const notifications = await Notification.find(
            notificationFilter
        )
            .select(notificationFields)
            .populate("booking", "bookingNumber status")
            .sort({ createdAt: -1, _id: -1 })
            .limit(50)
            .lean();

        const unreadCount = await Notification.countDocuments({
            ...notificationFilter,
            isRead: false
        });

        return res.status(200).json({
            success: true,
            unreadCount,
            count: notifications.length,
            notifications
        });

    } catch (error) {
        console.error("Get provider notifications error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve notifications."
        });
    }
};


// PROVIDER MARKS ONE NOTIFICATION AS READ
const markProviderNotificationRead = async (req, res) => {
    try {
        const { id } = req.params;
        const providerId = req.user.id;

        if (!mongoose.isValidObjectId(providerId)) {
            return res.status(401).json({
                success: false,
                message: "Invalid provider account."
            });
        }

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid notification ID."
            });
        }

        const notificationFilter = {
            _id: id,
            recipientRole: "provider",
            recipientId: providerId
        };

        // Update only if the notification is currently unread.
        // This preserves the original readAt timestamp.
        let notification = await Notification.findOneAndUpdate(
            {
                ...notificationFilter,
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

        // Check whether it was already read or does not belong to provider.
        if (!notification) {
            notification = await Notification.findOne(
                notificationFilter
            )
                .select(notificationFields)
                .lean();

            if (!notification) {
                return res.status(404).json({
                    success: false,
                    message: "Notification not found."
                });
            }
        }

        return res.status(200).json({
            success: true,
            message: notification.isRead
                ? "Notification is already marked as read."
                : "Notification marked as read.",
            notification
        });

    } catch (error) {
        console.error("Mark provider notification read error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to update notification."
        });
    }
};


// CUSTOMER VIEWS NOTIFICATIONS FOR THEIR OWN BOOKING
const getCustomerBookingNotifications = async (req, res) => {
    try {
        const { bookingNumber } = req.query;

        // Customer phone comes only from verified JWT
        const customerPhone = req.customer.phone;

        // Validate booking number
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

        // Verify booking ownership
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

        // Retrieve notifications belonging to this customer and booking
        const notifications = await Notification.find({
            recipientRole: "customer",
            customerPhone,
            booking: booking._id
        })
            .select(notificationFields)
            .populate("booking", "bookingNumber status")
            .sort({ createdAt: -1, _id: -1 })
            .limit(50)
            .lean();

        return res.status(200).json({
            success: true,
            bookingNumber: booking.bookingNumber,
            count: notifications.length,
            notifications
        });

    } catch (error) {
        console.error("Get customer notifications error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve customer notifications."
        });
    }
};


// EXPORT CONTROLLERS

module.exports = {
    getProviderNotifications,
    markProviderNotificationRead,
    getCustomerBookingNotifications
};
