
const mongoose = require("mongoose");

const commissionPaymentSchema = new mongoose.Schema(
    {
        invoice: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "CommissionInvoice",
            required: true
        },

        provider: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Provider",
            required: true,
            index: true
        },

        // Booking commissions included in this payment.
        // Empty array supports invoice-level bank transfers.
        bookingCommissions: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "BookingCommission"
            }
        ],

        // invoice = full/partial invoice payment
        // service = individual service commission
        // weekly = multiple commissions from the same week
        paymentScope: {
            type: String,
            enum: ["invoice", "service", "weekly"],
            default: "invoice"
        },

        amount: {
            type: Number,
            required: true,
            min: 0.01
        },

        // Payment method
        paymentMethod: {
            type: String,
            enum: ["bank_transfer", "payhere", "other"],
            default: "bank_transfer"
        },

        // Bank transfer reference or PayHere order reference
        paymentReference: {
            type: String,
            trim: true,
            maxlength: 100,
            default: null
        },

        // Required for manual bank transfer only
        paymentProof: {
            type: String,
            default: null
        },

        // PayHere details
        gatewayOrderId: {
            type: String,
            trim: true,
            default: null
        },

        gatewayPaymentId: {
            type: String,
            trim: true,
            default: null
        },

        gatewayStatus: {
            type: String,
            trim: true,
            default: null
        },

        gatewayCurrency: {
            type: String,
            uppercase: true,
            trim: true,
            default: "LKR"
        },

        gatewayPaidAt: {
            type: Date,
            default: null
        },

        // Payment approval status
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

// Provider payment history
commissionPaymentSchema.index({
    provider: 1,
    submittedAt: -1
});

// Find payments associated with specific booking commissions
commissionPaymentSchema.index({
    bookingCommissions: 1,
    status: 1
});

// Only one pending payment per invoice
commissionPaymentSchema.index(
    { invoice: 1 },
    {
        unique: true,
        partialFilterExpression: {
            status: "pending"
        }
    }
);

// Prevent duplicate PayHere order IDs
commissionPaymentSchema.index(
    { gatewayOrderId: 1 },
    {
        unique: true,
        partialFilterExpression: {
            gatewayOrderId: { $type: "string" }
        }
    }
);

// Prevent duplicate PayHere payment IDs
commissionPaymentSchema.index(
    { gatewayPaymentId: 1 },
    {
        unique: true,
        partialFilterExpression: {
            gatewayPaymentId: { $type: "string" }
        }
    }
);

module.exports = mongoose.model(
    "CommissionPayment",
    commissionPaymentSchema
);
