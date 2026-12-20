
const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
    {
        recipientRole: {
            type: String,
            enum: ["customer", "provider", "admin"],
            required: true
        },

        recipientId: {
            type: mongoose.Schema.Types.ObjectId,
            default: null
        },

        customerPhone: {
            type: String,
            trim: true,
            default: null
        },

        booking: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Booking",
            default: null
        },

        title: {
            type: String,
            required: true,
            trim: true
        },

        message: {
            type: String,
            required: true,
            trim: true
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
                "general"
            ],
            default: "general"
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
    { timestamps: true }
);

notificationSchema.index({
    recipientId: 1,
    isRead: 1,
    createdAt: -1
});

notificationSchema.index({
    customerPhone: 1,
    createdAt: -1
});

module.exports = mongoose.model("Notification", notificationSchema);
