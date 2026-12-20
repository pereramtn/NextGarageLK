
const mongoose = require("mongoose");

const commissionInvoiceSchema = new mongoose.Schema(
    {
        invoiceNumber: {
            type: String,
            required: true,
            unique: true,
            trim: true
        },

        provider: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Provider",
            required: true,
            index: true
        },

        // Weekly billing period
        periodStart: {
            type: Date,
            required: true
        },

        periodEnd: {
            type: Date,
            required: true
        },

        // Commission details
        totalServiceValue: {
            type: Number,
            required: true,
            min: 0,
            default: 0
        },

        commissionRate: {
            type: Number,
            required: true,
            min: 0,
            max: 100
        },

        totalCommission: {
            type: Number,
            required: true,
            min: 0,
            default: 0
        },

        paidAmount: {
            type: Number,
            default: 0,
            min: 0
        },

        outstandingAmount: {
            type: Number,
            required: true,
            min: 0
        },

        // Bookings included in this invoice
        bookings: [{
            type: mongoose.Schema.Types.ObjectId,
            ref: "Booking",
            required: true
        }],

        status: {
            type: String,
            enum: [
                "unpaid",
                "payment_submitted",
                "partially_paid",
                "paid",
                "overdue",
                "rejected"
            ],
            default: "unpaid",
            index: true
        },

        issuedAt: {
            type: Date,
            default: Date.now
        },

        dueDate: {
            type: Date,
            required: true,
            index: true
        },

        paidAt: {
            type: Date,
            default: null
        },

        // Payment verification
        paymentSubmittedAt: {
            type: Date,
            default: null
        },

        paymentReference: {
            type: String,
            trim: true,
            maxlength: 100,
            default: null
        },

        paymentProof: {
            type: String,
            default: null
        },

        adminNote: {
            type: String,
            trim: true,
            maxlength: 500,
            default: null
        },

        verifiedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },

        verifiedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);


// Prevent duplicate invoices for the same provider and week
commissionInvoiceSchema.index(
    {
        provider: 1,
        periodStart: 1,
        periodEnd: 1
    },
    {
        unique: true
    }
);


// Efficient admin and provider queries
commissionInvoiceSchema.index({
    status: 1,
    dueDate: 1
});

commissionInvoiceSchema.index({
    provider: 1,
    createdAt: -1
});


module.exports = mongoose.model(
    "CommissionInvoice",
    commissionInvoiceSchema
);
