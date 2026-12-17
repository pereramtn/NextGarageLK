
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

        verificationStatus: {
            type: String,
            enum: ["pending", "approved", "rejected"],
            default: "pending"
        },

        isPhoneVerified: {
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

        isVerified: {
            type: Boolean,
            default: false
        }
    },
    {
        timestamps: true
    }
);

// Geospatial index for nearest provider search
providerSchema.index({
    location: "2dsphere"
});

module.exports = mongoose.model("Provider", providerSchema);
