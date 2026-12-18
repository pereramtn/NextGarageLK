
const mongoose = require("mongoose");

const walletTopUpSchema = new mongoose.Schema(
    {
        provider: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Provider",
            required: true,
            index: true
        },

        amount: {
            type: Number,
            required: true,
            min: 100
        },

        paymentMethod: {
            type: String,
            enum: ["bank_transfer", "payhere"],
            default: "bank_transfer",
            required: true
        },

        paymentReference: {
            type: String,
            required: true,
            trim: true,
            maxlength: 100
        },

        receiptImage: {
            type: String,
            default: null
        },

        status: {
            type: String,
            enum: ["pending", "approved", "rejected"],
            default: "pending",
            index: true
        },

        adminNote: {
            type: String,
            trim: true,
            default: "",
            maxlength: 500
        },

        reviewedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },

        reviewedAt: {
            type: Date,
            default: null
        },

        walletTransaction: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "WalletTransaction",
            default: null
        }
    },
    { timestamps: true }
);

walletTopUpSchema.index({ provider: 1, createdAt: -1 });

module.exports = mongoose.model("WalletTopUp", walletTopUpSchema);
