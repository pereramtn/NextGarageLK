
const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema(
    {
        bookingNumber: {
            type: String,
            required: true,
            unique: true,
            index: true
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

        status: {
            type: String,
            enum: [
                "pending",
                "accepted",
                "rejected",
                "in_progress",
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

        completedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

bookingSchema.index({ provider: 1, status: 1, createdAt: -1 });
bookingSchema.index({ customerPhone: 1, createdAt: -1 });

module.exports = mongoose.model("Booking", bookingSchema);
