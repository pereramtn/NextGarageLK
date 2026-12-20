
const mongoose = require("mongoose");

const commissionPaymentSchema = new mongoose.Schema(
    {
        invoice: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "CommissionInvoice",
            required: true,
            index: true
        },

        provider: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Provider",
            required: true,
            index: true
        },

        amount: {
            type: Number,
            required: true,
            min: 0.01
        },

        paymentMethod: {
            type: String,
            enum: ["bank_transfer", "other"],
            default: "bank_transfer"
        },

        paymentReference: {
            type: String,
            trim: true,
            maxlength: 100,
            required: true
        },

        paymentProof: {
            type: String,
            required: true
        },

        status: {
            type: String,
            enum: ["pending", "approved", "rejected"],
            default: "pending",
            index: true
        },

        submittedAt: {
            type: Date,
            default: Date.now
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

        adminNote: {
            type: String,
            trim: true,
            maxlength: 500,
            default: null
        }
    },
    {
        timestamps: true
    }
);


commissionPaymentSchema.index({
    provider: 1,
    submittedAt: -1
});

commissionPaymentSchema.index({
    status: 1,
    submittedAt: -1
});


module.exports = mongoose.model(
    "CommissionPayment",
    commissionPaymentSchema
);
