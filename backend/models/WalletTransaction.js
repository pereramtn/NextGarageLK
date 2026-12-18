
const mongoose = require("mongoose");

const walletTransactionSchema = new mongoose.Schema(
    {
        // Provider who owns this transaction
        provider: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Provider",
            required: true,
            index: true
        },

        // Related booking (used for commission transactions)
        booking: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Booking",
            default: null
        },

        // Transaction category
        type: {
            type: String,
            enum: [
                "commission",
                "topup",
                "refund",
                "admin_adjustment"
            ],
            required: true
        },

        // credit = money added
        // debit = money deducted
        direction: {
            type: String,
            enum: ["credit", "debit"],
            required: true
        },

        // Transaction amount (always positive)
        amount: {
            type: Number,
            required: true,
            min: 0.01
        },

        balanceBefore: {
            type: Number,
            required: true
        },

        balanceAfter: {
            type: Number,
            required: true
        },

        // Unique key to prevent duplicate transactions
        idempotencyKey: {
            type: String,
            required: true,
            unique: true,
            trim: true
        },

        description: {
            type: String,
            trim: true,
            default: ""
        },

        // Admin who approved or created the transaction
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        }
    },
    {
        timestamps: true
    }
);

// Provider transaction history
walletTransactionSchema.index({
    provider: 1,
    createdAt: -1
});

// Booking commission lookup
walletTransactionSchema.index({
    booking: 1,
    type: 1
});

module.exports = mongoose.model(
    "WalletTransaction",
    walletTransactionSchema
);
