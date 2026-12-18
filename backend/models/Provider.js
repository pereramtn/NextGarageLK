
const mongoose = require("mongoose");

const providerSchema = new mongoose.Schema(
    {
        // Basic provider details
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

        // Garage / Business details
        businessName: {
            type: String,
            required: true,
            trim: true
        },

        businessAddress: {
            type: String,
            required: true,
            trim: true
        },

        businessDescription: {
            type: String,
            trim: true,
            maxlength: 1000,
            default: ""
        },

        profileImage: {
            type: String,
            default: null
        },

        garageImages: {
            type: [String],
            default: []
        },

        // Provider location (GeoJSON)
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

        // Supported vehicle types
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

        // Document verification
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

        // Uploaded verification documents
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

        // Overall verification status
        isVerified: {
            type: Boolean,
            default: false
        },

        // Provider-controlled availability
        // true = Available for customer bookings
        // false = Not currently accepting bookings
        isActive: {
            type: Boolean,
            default: false
        },

        // Admin-controlled access permission
        // allowed = Provider can use the system
        // suspended = Temporarily suspended by admin
        adminAccessStatus: {
            type: String,
            enum: ["allowed", "suspended"],
            default: "allowed"
        },

        // Temporary suspension details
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

        // Permanent blocking by admin
        isBlocked: {
            type: Boolean,
            default: false
        },

        // Admin approval details
        approvedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },

        approvedAt: {
            type: Date,
            default: null
        },

        // Provider rating summary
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
        // Customer report summary
        totalReports: {
            type: Number,
            default: 0,
            min: 0
        },

        // Provider wallet
        walletBalance: {
            type: Number,
            default: 0,
            select: false
        },

        // Total commission deducted from provider wallet
        totalCommissionPaid: {
            type: Number,
            default: 0,
            min: 0,
            select: false
        },

        // Total verified wallet top-ups
        totalWalletTopUps: {
            type: Number,
            default: 0,
            min: 0,
            select: false
        },
    },


    {
        timestamps: true
    }
);

// Geospatial index for finding nearby providers
providerSchema.index({
    location: "2dsphere"
});

module.exports = mongoose.model("Provider", providerSchema);
