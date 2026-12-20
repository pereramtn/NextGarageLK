
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },

        // Admin username
        username: {
            type: String,
            trim: true,
            sparse: true,
            unique: true,
            maxlength: 50,
            required: function () {
                return this.role === "admin";
            }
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
            enum: ["customer", "admin"],
            default: "customer"
        },

        isPhoneVerified: {
            type: Boolean,
            default: false
        },

        isBlocked: {
            type: Boolean,
            default: false
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("User", userSchema);
