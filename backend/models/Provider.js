
const mongoose = require("mongoose");

const providerReportSchema = new mongoose.Schema(
    {
        provider: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Provider",
            required: true
        },

        customerPhone: {
            type: String,
            required: true,
            trim: true
        },

        booking: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Booking",
            default: null
        },

        reason: {
            type: String,
            required: true,
            enum: [
                "fake_provider",
                "incorrect_information",
                "fraud_or_scam",
                "bad_behaviour",
                "poor_service",
                "unresponsive_provider",
                "other"
            ]
        },

        description: {
            type: String,
            trim: true,
            maxlength: 1000,
            default: ""
        },

        status: {
            type: String,
            enum: [
                "pending",
                "under_review",
                "resolved",
                "dismissed"
            ],
            default: "pending"
        },

        adminNote: {
            type: String,
            trim: true,
            maxlength: 1000,
            default: ""
        },

        reviewedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },

        reviewedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

// Prevent duplicate reports from the same customer
// against the same provider.
providerReportSchema.index(
    {
        provider: 1,
        customerPhone: 1
    },
    {
        unique: true
    }
);

// Admin report filtering
providerReportSchema.index({
    status: 1,
    createdAt: -1
});

module.exports = mongoose.model(
    "ProviderReport",
    providerReportSchema
);
