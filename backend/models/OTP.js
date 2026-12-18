
const mongoose = require("mongoose");

const otpSchema = new mongoose.Schema(
    {
        phone: {
            type: String,
            required: true,
            trim: true
        },

        purpose: {
            type: String,
            enum: [
                "provider_verification",
                "customer_booking"
            ],
            default: "provider_verification",
            required: true
        },

        otpHash: {
            type: String,
            required: true
        },

        attempts: {
            type: Number,
            default: 0,
            min: 0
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

// One OTP per phone number and purpose
otpSchema.index(
    { phone: 1, purpose: 1 },
    { unique: true }
);

module.exports = mongoose.model("OTP", otpSchema);
