
const mongoose = require("mongoose");

const systemSettingSchema = new mongoose.Schema(
    {
        // Only one global settings document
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

        // Minimum wallet balance required to stay active
        minimumWalletBalance: {
            type: Number,
            default: 1000,
            min: 0
        },

        // Number of valid reports required for automatic suspension
        providerReportThreshold: {
            type: Number,
            default: 3,
            min: 1
        },

        // Admin who last updated these settings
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
