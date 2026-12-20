
const mongoose = require("mongoose");

const CommissionInvoice = require("../models/CommissionInvoice");
const CommissionPayment = require("../models/CommissionPayment");
const Provider = require("../models/Provider");

const getProviderId = (req) => {
    return req.user?.id || req.user?._id || req.user?.userId;
};

const roundMoney = (value) =>
    Math.round((Number(value) + Number.EPSILON) * 100) / 100;

// GET PROVIDER'S COMMISSION INVOICES
const getMyCommissionInvoices = async (req, res) => {
    try {
        const providerId = getProviderId(req);

        if (!providerId || !mongoose.Types.ObjectId.isValid(providerId)) {
            return res.status(401).json({
                success: false,
                message: "Invalid provider authentication."
            });
        }

        const invoices = await CommissionInvoice.find({
            provider: providerId
        })
            .sort({ issuedAt: -1 })
            .select("-__v");

        const summary = invoices.reduce(
            (result, invoice) => {
                result.totalInvoices++;

                result.totalCommission += Number(invoice.totalCommission || 0);
                result.totalPaid += Number(invoice.paidAmount || 0);
                result.totalOutstanding += Number(
                    invoice.outstandingAmount || 0
                );

                if (invoice.status === "overdue") {
                    result.overdueInvoices++;
                }

                return result;
            },
            {
                totalInvoices: 0,
                totalCommission: 0,
                totalPaid: 0,
                totalOutstanding: 0,
                overdueInvoices: 0
            }
        );

        Object.keys(summary).forEach((key) => {
            if (key !== "totalInvoices" && key !== "overdueInvoices") {
                summary[key] = roundMoney(summary[key]);
            }
        });

        return res.status(200).json({
            success: true,
            summary,
            invoices
        });
    } catch (error) {
        console.error("Get provider commission invoices error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve commission invoices."
        });
    }
};

// GET SINGLE COMMISSION INVOICE DETAILS
const getMyCommissionInvoiceDetails = async (req, res) => {
    try {
        const providerId = getProviderId(req);
        const { invoiceId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(invoiceId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid invoice ID."
            });
        }

        const invoice = await CommissionInvoice.findOne({
            _id: invoiceId,
            provider: providerId
        })
            .populate({
                path: "bookings",
                select: "bookingNumber serviceType finalPrice status completedAt"
            })
            .select("-__v");

        if (!invoice) {
            return res.status(404).json({
                success: false,
                message: "Commission invoice not found."
            });
        }

        const payments = await CommissionPayment.find({
            invoice: invoice._id,
            provider: providerId
        })
            .sort({ submittedAt: -1 })
            .select("-__v");

        return res.status(200).json({
            success: true,
            invoice,
            payments
        });
    } catch (error) {
        console.error("Get commission invoice details error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve invoice details."
        });
    }
};

// SUBMIT COMMISSION PAYMENT PROOF
const submitCommissionPayment = async (req, res) => {
    const session = await mongoose.startSession();

    try {
        const providerId = getProviderId(req);
        const { invoiceId } = req.params;
        const {
            amount,
            paymentMethod,
            paymentReference
        } = req.body;

        if (!mongoose.Types.ObjectId.isValid(invoiceId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid invoice ID."
            });
        }

        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Please upload your payment proof."
            });
        }

        const paymentAmount = Number(amount);
        const reference = String(paymentReference || "").trim();

        if (!Number.isFinite(paymentAmount) || paymentAmount <= 0) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid payment amount."
            });
        }

        if (!["bank_transfer", "other"].includes(paymentMethod)) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment method."
            });
        }

        if (!reference || reference.length > 100) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid payment reference."
            });
        }

        const provider = await Provider.findById(providerId).select("_id");

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider account not found."
            });
        }

        let createdPayment = null;

        await session.withTransaction(async () => {
            const invoice = await CommissionInvoice.findOne({
                _id: invoiceId,
                provider: providerId
            }).session(session);

            if (!invoice) {
                throw new Error("INVOICE_NOT_FOUND");
            }

            if (
                !["unpaid", "partially_paid", "overdue", "rejected"].includes(
                    invoice.status
                )
            ) {
                throw new Error("INVOICE_NOT_AVAILABLE");
            }

            if (Number(invoice.outstandingAmount) <= 0) {
                throw new Error("NO_OUTSTANDING_AMOUNT");
            }

            if (paymentAmount > Number(invoice.outstandingAmount) + 0.001) {
                throw new Error("PAYMENT_EXCEEDS_OUTSTANDING");
            }

            const existingPendingPayment = await CommissionPayment.findOne({
                invoice: invoice._id,
                status: "pending"
            }).session(session);

            if (existingPendingPayment) {
                throw new Error("PENDING_PAYMENT_EXISTS");
            }

            const payment = await CommissionPayment.create(
                [{
                    invoice: invoice._id,
                    provider: providerId,
                    amount: roundMoney(paymentAmount),
                    paymentMethod,
                    paymentReference: reference,
                    paymentProof: `/uploads/${req.file.filename}`,
                    status: "pending",
                    submittedAt: new Date()
                }],
                { session }
            );

            const updatedInvoice = await CommissionInvoice.updateOne(
                {
                    _id: invoice._id,
                    provider: providerId,
                    status: invoice.status
                },
                {
                    $set: {
                        status: "payment_submitted",
                        paymentSubmittedAt: new Date(),
                        paymentReference: reference,
                        paymentProof: `/uploads/${req.file.filename}`
                    }
                },
                { session }
            );

            if (updatedInvoice.modifiedCount !== 1) {
                throw new Error("INVOICE_UPDATE_FAILED");
            }

            createdPayment = payment[0];
        });

        return res.status(201).json({
            success: true,
            message: "Payment proof submitted successfully. Waiting for admin verification.",
            payment: createdPayment
        });
    } catch (error) {
        console.error("Submit commission payment error:", error);

        const errorResponses = {
            INVOICE_NOT_FOUND: [404, "Commission invoice not found."],
            INVOICE_NOT_AVAILABLE: [400, "This invoice is not available for payment submission."],
            NO_OUTSTANDING_AMOUNT: [400, "This invoice has no outstanding amount."],
            PAYMENT_EXCEEDS_OUTSTANDING: [400, "Payment amount cannot exceed the outstanding amount."],
            PENDING_PAYMENT_EXISTS: [409, "A payment for this invoice is already waiting for admin verification."],
            INVOICE_UPDATE_FAILED: [409, "Invoice could not be updated. Please try again."]
        };

        const errorResponse = errorResponses[error.message];

        return res.status(errorResponse ? errorResponse[0] : 500).json({
            success: false,
            message: errorResponse
                ? errorResponse[1]
                : "Failed to submit commission payment."
        });
    } finally {
        await session.endSession();
    }
};

module.exports = {
    getMyCommissionInvoices,
    getMyCommissionInvoiceDetails,
    submitCommissionPayment
};
