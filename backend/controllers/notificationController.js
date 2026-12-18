
const mongoose = require("mongoose");

const Notification = require("../models/Notification");
const Booking = require("../models/Booking");

// Provider views their notifications
const getProviderNotifications = async (req, res) => {
    try {
        const notifications = await Notification.find({
            recipientRole: "provider",
            recipientId: req.user.id
        })
            .populate("booking", "bookingNumber status")
            .sort({ createdAt: -1 })
            .limit(50);

        const unreadCount = await Notification.countDocuments({
            recipientRole: "provider",
            recipientId: req.user.id,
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


// Provider marks one notification as read
const markProviderNotificationRead = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid notification ID."
            });
        }

        const notification = await Notification.findOneAndUpdate(
            {
                _id: id,
                recipientRole: "provider",
                recipientId: req.user.id
            },
            {
                $set: {
                    isRead: true,
                    readAt: new Date()
                }
            },
            {
                new: true
            }
        );

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: "Notification not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Notification marked as read.",
            notification
        });

    } catch (error) {
        console.error("Mark notification read error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to update notification."
        });
    }
};


// Customer views notifications for their own booking
const getCustomerBookingNotifications = async (req, res) => {
    try {
        const { bookingNumber } = req.query;

        // Get phone number from verified customer JWT
        const customerPhone = req.customer.phone;

        if (
            typeof bookingNumber !== "string" ||
            !bookingNumber.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Booking number is required."
            });
        }

        // Find only this customer's booking
        const booking = await Booking.findOne({
            bookingNumber: bookingNumber.trim().toUpperCase(),
            customerPhone: customerPhone
        }).select("_id bookingNumber");

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "Booking not found."
            });
        }

        const notifications = await Notification.find({
            recipientRole: "customer",
            customerPhone: customerPhone,
            booking: booking._id
        })
            .sort({ createdAt: -1 })
            .limit(50);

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


module.exports = {
    getProviderNotifications,
    markProviderNotificationRead,
    getCustomerBookingNotifications
};
