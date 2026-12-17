
const mongoose = require("mongoose");

const otpSchema = new mongoose.Schema(
    {
        phone: {
            type: String,
            required: true
        },

        otpHash: {
            type: String,
            required: true
        },

        attempts: {
            type: Number,
            default: 0
        },

        expiresAt: {
            type: Date,
            required: true,
            expires: 0
        }
    },
    {
        timestamps: true
    }
);

otpSchema.index({ phone: 1 }, { unique: true });

module.exports = mongoose.model("OTP", otpSchema);
