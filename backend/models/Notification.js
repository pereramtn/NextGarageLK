
const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
    {
        recipientRole: {
            type: String,
            enum: ["customer", "provider", "admin"],
            required: true,
            index: true
        },

        recipientId: {
            type: mongoose.Schema.Types.ObjectId,
            default: null,
            index: true
        },

        customerPhone: {
            type: String,
            trim: true,
            default: null,
            index: true
        },

        booking: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Booking",
            default: null
        },

        title: {
            type: String,
            required: true,
            trim: true,
            maxlength: 120
        },

        message: {
            type: String,
            required: true,
            trim: true,
            maxlength: 1000
        },

        type: {
            type: String,
            enum: [
                "booking_created",
                "booking_accepted",
                "booking_rejected",
                "booking_cancelled",
                "service_started",
                "price_submitted",
                "price_confirmed",
                "price_disputed",

                "wallet_topup",

                "commission_invoice",
                "commission_payment_reminder",
                "commission_payment_approved",
                "commission_payment_rejected",
                "commission_account_suspended",
                "commission_reminder",
                "commission_overdue",
                "commission_payment",

                "general"
            ],
            default: "general",
            required: true
        },

        isRead: {
            type: Boolean,
            default: false
        },

        readAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

// Provider/Admin notification lookup
notificationSchema.index({
    recipientRole: 1,
    recipientId: 1,
    isRead: 1,
    createdAt: -1
});

// Customer notification lookup
notificationSchema.index({
    recipientRole: 1,
    customerPhone: 1,
    createdAt: -1
});

// Booking notification lookup
notificationSchema.index({
    booking: 1,
    createdAt: -1
});

module.exports = mongoose.model(
    "Notification",
    notificationSchema
);
