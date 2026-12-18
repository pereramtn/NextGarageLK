
const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema(
    {
        bookingNumber: {
            type: String,
            required: true,
            unique: true,
            index: true
        },
        idempotencyKey: {
            type: String,
            trim: true,
            default: undefined
        },

        provider: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Provider",
            required: true
        },

        service: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Service",
            default: null
        },

        customerName: {
            type: String,
            required: true,
            trim: true
        },

        customerPhone: {
            type: String,
            required: true,
            trim: true
        },

        vehicleType: {
            type: String,
            required: true,
            trim: true
        },

        vehicleNumber: {
            type: String,
            trim: true,
            default: ""
        },

        issueDescription: {
            type: String,
            required: true,
            trim: true
        },

        customerLocation: {
            type: {
                type: String,
                enum: ["Point"],
                default: "Point"
            },
            coordinates: {
                type: [Number],
                required: true
            }
        },

        locationAddress: {
            type: String,
            trim: true,
            default: ""
        },

        // Booking lifecycle
        status: {
            type: String,
            enum: [
                "pending",
                "accepted",
                "rejected",
                "in_progress",
                "awaiting_price_confirmation",
                "price_disputed",
                "completed",
                "cancelled"
            ],
            default: "pending"
        },

        providerResponseAt: {
            type: Date,
            default: null
        },

        rejectionReason: {
            type: String,
            default: ""
        },


        // Customer cancellation details
        cancellationReason: {
            type: String,
            trim: true,
            maxlength: 500,
            default: ""
        },

        cancelledAt: {
            type: Date,
            default: null
        },

        // Service progress timestamps
        serviceStartedAt: {
            type: Date,
            default: null
        },

        serviceFinishedAt: {
            type: Date,
            default: null
        },

        // Final service price
        finalPrice: {
            type: Number,
            min: 0,
            default: null
        },

        priceSubmittedAt: {
            type: Date,
            default: null
        },

        // Customer price confirmation
        priceConfirmedAt: {
            type: Date,
            default: null
        },

        priceDisputedAt: {
            type: Date,
            default: null
        },

        priceDisputeReason: {
            type: String,
            trim: true,
            default: ""
        },

        completedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

bookingSchema.index({ provider: 1, bookingNumber: 1 });
bookingSchema.index({ provider: 1, customerName: 1 });
bookingSchema.index({ provider: 1, vehicleType: 1, createdAt: -1 });

bookingSchema.index(
    { idempotencyKey: 1 },
    { unique: true, sparse: true }
);

module.exports = mongoose.model("Booking", bookingSchema);
