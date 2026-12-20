
const mongoose = require("mongoose");

const Notification = require("../models/Notification");
const Booking = require("../models/Booking");


// ALLOWED NOTIFICATION TYPES
const ALLOWED_NOTIFICATION_TYPES = [
    "booking_created",
    "booking_accepted",
    "booking_rejected",
    "service_started",
    "price_submitted",
    "price_confirmed",
    "price_disputed",
    "wallet_topup",
    "general",
    "booking_cancelled",
    "commission_invoice",
    "commission_payment_reminder",
    "commission_account_suspended",
    "commission_payment_approved",
    "commission_payment_rejected",
    "commission_reminder",
    "commission_overdue",
    "commission_payment"
];


// VALIDATE NOTIFICATION DATA
const validateNotificationData = ({
    title,
    message,
    type
}) => {
    if (
        typeof title !== "string" ||
        !title.trim() ||
        title.trim().length > 120
    ) {
        return false;
    }

    if (
        typeof message !== "string" ||
        !message.trim() ||
        message.trim().length > 1000
    ) {
        return false;
    }

    if (
        typeof type !== "string" ||
        !ALLOWED_NOTIFICATION_TYPES.includes(type)
    ) {
        return false;
    }

    return true;
};


// VALIDATE OPTIONAL BOOKING ID
const validateBookingId = (bookingId) => {
    if (bookingId === undefined || bookingId === null) {
        return true;
    }

    return mongoose.isValidObjectId(bookingId);
};


// CHECK PROVIDER BOOKING OWNERSHIP
const isProviderBookingOwner = async (
    providerId,
    bookingId
) => {
    if (!bookingId) {
        return true;
    }

    const booking = await Booking.findOne({
        _id: bookingId,
        provider: providerId
    }).select("_id");

    return Boolean(booking);
};


// CHECK CUSTOMER BOOKING OWNERSHIP
const isCustomerBookingOwner = async (
    customerPhone,
    bookingId
) => {
    if (!bookingId) {
        return true;
    }

    const booking = await Booking.findOne({
        _id: bookingId,
        customerPhone
    }).select("_id");

    return Boolean(booking);
};


// CREATE A PROVIDER NOTIFICATION
const notifyProvider = async ({
    providerId,
    bookingId,
    title,
    message,
    type
}) => {
    try {
        // Validate provider ID
        if (!mongoose.isValidObjectId(providerId)) {
            console.error(
                "Provider notification rejected: Invalid provider ID."
            );

            return null;
        }

        // Validate booking ID
        if (!validateBookingId(bookingId)) {
            console.error(
                "Provider notification rejected: Invalid booking ID."
            );

            return null;
        }

        // Validate notification content
        if (!validateNotificationData({
            title,
            message,
            type
        })) {
            console.error(
                "Provider notification rejected: Invalid notification data."
            );

            return null;
        }

        // Verify that the booking belongs to this provider
        const ownsBooking = await isProviderBookingOwner(
            providerId,
            bookingId
        );

        if (!ownsBooking) {
            console.error(
                "Provider notification rejected: Booking ownership mismatch."
            );

            return null;
        }

        // Create notification
        const notification = await Notification.create({
            recipientRole: "provider",
            recipientId: providerId,
            customerPhone: null,
            booking: bookingId || null,
            title: title.trim(),
            message: message.trim(),
            type
        });

        return notification;

    } catch (error) {
        console.error(
            "Provider notification error:",
            error.message
        );

        return null;
    }
};


// CREATE A CUSTOMER NOTIFICATION
const notifyCustomer = async ({
    customerPhone,
    bookingId,
    title,
    message,
    type
}) => {
    try {
        // Validate customer phone
        if (
            typeof customerPhone !== "string" ||
            !/^[0-9+\-\s()]{7,20}$/.test(customerPhone.trim())
        ) {
            console.error(
                "Customer notification rejected: Invalid customer phone."
            );

            return null;
        }

        const normalizedPhone = customerPhone.trim();

        // Validate booking ID
        if (!validateBookingId(bookingId)) {
            console.error(
                "Customer notification rejected: Invalid booking ID."
            );

            return null;
        }

        // Validate notification content
        if (!validateNotificationData({
            title,
            message,
            type
        })) {
            console.error(
                "Customer notification rejected: Invalid notification data."
            );

            return null;
        }

        // Verify that the booking belongs to this customer
        const ownsBooking = await isCustomerBookingOwner(
            normalizedPhone,
            bookingId
        );

        if (!ownsBooking) {
            console.error(
                "Customer notification rejected: Booking ownership mismatch."
            );

            return null;
        }

        // Create notification
        const notification = await Notification.create({
            recipientRole: "customer",
            recipientId: null,
            customerPhone: normalizedPhone,
            booking: bookingId || null,
            title: title.trim(),
            message: message.trim(),
            type
        });

        return notification;

    } catch (error) {
        console.error(
            "Customer notification error:",
            error.message
        );

        return null;
    }
};


module.exports = {
    notifyProvider,
    notifyCustomer
};
