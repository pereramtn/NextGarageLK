
const mongoose = require("mongoose");

const providerSchema = new mongoose.Schema(
    {
        // Basic provider account details
        name: {
            type: String,
            required: true,
            trim: true
        },

        phone: {
            type: String,
            required: true,
            unique: true,
            trim: true
        },

        email: {
            type: String,
            lowercase: true,
            trim: true,
            sparse: true,
            unique: true
        },

        password: {
            type: String,
            required: true,
            select: false
        },

        role: {
            type: String,
            enum: ["provider"],
            default: "provider"
        },

        // Business details
        businessName: {
            type: String,
            trim: true,
            default: ""
        },

        businessAddress: {
            type: String,
            trim: true,
            default: ""
        },

        businessCity: {
            type: String,
            trim: true,
            default: ""
        },

        businessDescription: {
            type: String,
            trim: true,
            maxlength: 1000,
            default: ""
        },

        businessDetailsStatus: {
            type: String,
            enum: ["incomplete", "submitted"],
            default: "incomplete"
        },

        profileImage: {
            type: String,
            default: null
        },

        garageImages: {
            type: [String],
            default: []
        },

        location: {
            type: {
                type: String,
                enum: ["Point"]
            },
            coordinates: {
                type: [Number]
            }
        },

        vehicleTypes: [
            {
                type: String,
                trim: true
            }
        ],

        // Phone verification
        isPhoneVerified: {
            type: Boolean,
            default: false
        },

        // Admin verification
        verificationStatus: {
            type: String,
            enum: ["pending", "approved", "rejected"],
            default: "pending"
        },

        documentStatus: {
            type: String,
            enum: [
                "not_submitted",
                "submitted",
                "approved",
                "rejected"
            ],
            default: "not_submitted"
        },

        documents: {
            type: {
                nicFront: {
                    type: String,
                    default: null
                },
                nicBack: {
                    type: String,
                    default: null
                },
                garagePhoto: {
                    type: String,
                    default: null
                },
                businessDocument: {
                    type: String,
                    default: null
                }
            },
            default: {},
            select: false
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

        // Admin access control
        adminAccessStatus: {
            type: String,
            enum: ["allowed", "suspended"],
            default: "allowed"
        },

        suspensionReason: {
            type: String,
            default: ""
        },

        suspendedAt: {
            type: Date,
            default: null
        },

        suspendedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },

        isBlocked: {
            type: Boolean,
            default: false
        },

        // Commission overdue automatic suspension
        commissionSuspended: {
            type: Boolean,
            default: false
        },

        commissionSuspendedAt: {
            type: Date,
            default: null
        },

        commissionSuspensionReason: {
            type: String,
            default: ""
        },

        approvedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },

        approvedAt: {
            type: Date,
            default: null
        },

        // Reviews
        averageRating: {
            type: Number,
            default: 0,
            min: 0,
            max: 5
        },

        totalReviews: {
            type: Number,
            default: 0,
            min: 0
        },

        totalReports: {
            type: Number,
            default: 0,
            min: 0
        },

        // Wallet
        walletBalance: {
            type: Number,
            default: 0,
            select: false
        },

        totalCommissionPaid: {
            type: Number,
            default: 0,
            min: 0,
            select: false
        },

        totalWalletTopUps: {
            type: Number,
            default: 0,
            min: 0,
            select: false
        }
    },
    {
        timestamps: true
    }
);

// Geospatial index
providerSchema.index({
    location: "2dsphere"
});

// Provider access and commission suspension lookup
providerSchema.index({
    adminAccessStatus: 1,
    isBlocked: 1,
    commissionSuspended: 1
});

module.exports = mongoose.model("Provider", providerSchema);
