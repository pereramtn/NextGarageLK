
const mongoose = require("mongoose");

const bookingCommissionSchema = new mongoose.Schema(
    {
        booking: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Booking",
            required: true,
            unique: true
        },

        provider: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Provider",
            required: true,
            index: true
        },

        invoice: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "CommissionInvoice",
            default: null,
            index: true
        },

        servicePrice: {
            type: Number,
            required: true,
            min: 0
        },

        commissionRate: {
            type: Number,
            required: true,
            min: 0,
            max: 100
        },

        commissionAmount: {
            type: Number,
            required: true,
            min: 0
        },

        // Payment tracking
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

        status: {
            type: String,
            enum: [
                "unbilled",
                "invoiced",
                "partially_paid",
                "paid",
                "disputed",
                "cancelled"
            ],
            default: "unbilled",
            index: true
        },

        confirmedAt: {
            type: Date,
            required: true
        },

        invoicedAt: {
            type: Date,
            default: null
        },

        paidAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

bookingCommissionSchema.index({
    provider: 1,
    status: 1,
    confirmedAt: 1
});

bookingCommissionSchema.index({
    invoice: 1,
    status: 1
});

module.exports = mongoose.model(
    "BookingCommission",
    bookingCommissionSchema
);
