
const mongoose = require("mongoose");

const systemSettingSchema = new mongoose.Schema(
    {
        settingKey: {
            type: String,
            default: "global",
            unique: true,
            immutable: true
        },

        // Commission percentage
        commissionRate: {
            type: Number,
            default: 10,
            min: 0,
            max: 100
        },

        // Minimum wallet balance
        minimumWalletBalance: {
            type: Number,
            default: 1000,
            min: 0
        },

        // Weekly commission billing
        commissionBillingCycle: {
            type: String,
            enum: ["weekly"],
            default: "weekly"
        },

        // Provider must pay within 3 days
        commissionPaymentDeadlineDays: {
            type: Number,
            default: 3,
            min: 1,
            max: 30
        },

        // Automatic temporary suspension
        autoSuspendForOverdueCommission: {
            type: Boolean,
            default: true
        },

        // Provider report threshold
        providerReportThreshold: {
            type: Number,
            default: 3,
            min: 1
        },

        // Travel fee per kilometre (admin configurable)
        travelFeePerKm: {
            type: Number,
            default: 0,
            min: 0
        },

        // Minimum travel fee (admin configurable)
        minimumTravelFee: {
            type: Number,
            default: 0,
            min: 0
        },

        updatedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        }
    },
    {
        timestamps: true
    }
);

module.exports =
    mongoose.models.SystemSetting ||
    mongoose.model("SystemSetting", systemSettingSchema);
