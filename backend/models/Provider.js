
const mongoose = require("mongoose");

const providerSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },

        phone: {
            type: String,
            required: true,
            unique: true
        },

        email: {
            type: String,
            lowercase: true,
            trim: true
        },

        password: {
            type: String,
            required: true,
            select: false
        },

        role: {
            type: String,
            default: "provider"
        },

        businessName: {
            type: String,
            required: true
        },

        businessAddress: {
            type: String,
            required: true
        },

        location: {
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

        vehicleTypes: [{
            type: String
        }],

        isPhoneVerified: {
            type: Boolean,
            default: false
        },

        verificationStatus: {
            type: String,
            enum: ["pending", "approved", "rejected"],
            default: "pending"
        },

        documentStatus: {
            type: String,
            enum: ["not_submitted", "submitted", "approved", "rejected"],
            default: "not_submitted"
        },

        documents: {
            nicFront: String,
            nicBack: String,
            garagePhoto: String,
            businessDocument: String
        },

        rejectionReason: {
            type: String,
            default: ""
        },

        isVerified: {
            type: Boolean,
            default: false
        },

        isActive: {
            type: Boolean,
            default: false
        },

        isBlocked: {
            type: Boolean,
            default: false
        },

        approvedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User"
        },

        approvedAt: Date
    },
    {
        timestamps: true
    }
);

providerSchema.index({
    location: "2dsphere"
});

module.exports = mongoose.model("Provider", providerSchema);
