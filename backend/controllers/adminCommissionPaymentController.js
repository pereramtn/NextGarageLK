
const mongoose = require("mongoose");

const CommissionPayment = require("../models/CommissionPayment");
const CommissionInvoice = require("../models/CommissionInvoice");
const BookingCommission = require("../models/BookingCommission");
const Provider = require("../models/Provider");

const { notifyProvider } = require("../services/notificationService");

const getAdminId = (req) =>
    req.user?.id || req.user?._id || req.user?.userId;

const roundMoney = (value) =>
    Math.round((Number(value) + Number.EPSILON) * 100) / 100;

// GET PENDING COMMISSION PAYMENTS
const getPendingCommissionPayments = async (req, res) => {
    try {
        const payments = await CommissionPayment.find({
            status: "pending"
        })
            .populate("provider", "name phone email")
            .populate("invoice", "invoiceNumber totalCommission paidAmount outstandingAmount dueDate status")
            .sort({ submittedAt: 1 });

        return res.status(200).json({
            success: true,
            count: payments.length,
            payments
        });
    } catch (error) {
        console.error("Get pending commission payments error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve pending commission payments."
        });
    }
};

// GET COMMISSION INVOICES
const getAdminCommissionInvoices = async (req, res) => {
    try {
        const { status, providerId, from, to } = req.query;

        const filter = {};

        if (status) {
            const allowedStatuses = [
                "unpaid",
                "payment_submitted",
                "partially_paid",
                "paid",
                "overdue",
                "rejected"
            ];

            if (!allowedStatuses.includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid invoice status."
                });
            }

            filter.status = status;
        }

        if (providerId) {
            if (!mongoose.Types.ObjectId.isValid(providerId)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid provider ID."
                });
            }

            filter.provider = providerId;
        }

        if (from || to) {
            filter.issuedAt = {};

            if (from) {
                const fromDate = new Date(from);

                if (Number.isNaN(fromDate.getTime())) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid start date."
                    });
                }

                filter.issuedAt.$gte = fromDate;
            }

            if (to) {
                const toDate = new Date(to);

                if (Number.isNaN(toDate.getTime())) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid end date."
                    });
                }

                toDate.setHours(23, 59, 59, 999);
                filter.issuedAt.$lte = toDate;
            }
        }

        const invoices = await CommissionInvoice.find(filter)
            .populate("provider", "name phone email")
            .sort({ issuedAt: -1 });

        return res.status(200).json({
            success: true,
            count: invoices.length,
            invoices
        });
    } catch (error) {
        console.error("Get admin commission invoices error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve commission invoices."
        });
    }
};

// APPROVE COMMISSION PAYMENT
const approveCommissionPayment = async (req, res) => {
    const session = await mongoose.startSession();

    try {
        const adminId = getAdminId(req);
        const { paymentId } = req.params;
        const adminNote = String(req.body.adminNote || "").trim();

        if (!mongoose.Types.ObjectId.isValid(paymentId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment ID."
            });
        }

        let approvedPayment = null;
        let invoiceFullyPaid = false;
        let providerId = null;

        await session.withTransaction(async () => {
            const payment = await CommissionPayment.findOne({
                _id: paymentId,
                status: "pending"
            }).session(session);

            if (!payment) {
                throw new Error("PAYMENT_NOT_FOUND_OR_REVIEWED");
            }

            const invoice = await CommissionInvoice.findOne({
                _id: payment.invoice,
                provider: payment.provider
            }).session(session);

            if (!invoice) {
                throw new Error("INVOICE_NOT_FOUND");
            }

            const outstanding = Number(invoice.outstandingAmount || 0);
            const paymentAmount = Number(payment.amount || 0);

            if (
                outstanding <= 0 ||
                paymentAmount <= 0 ||
                paymentAmount > outstanding + 0.001
            ) {
                throw new Error("INVALID_PAYMENT_AMOUNT");
            }

            const newPaidAmount = roundMoney(
                Number(invoice.paidAmount || 0) + paymentAmount
            );

            const newOutstanding = roundMoney(
                Math.max(0, Number(invoice.totalCommission) - newPaidAmount)
            );

            invoice.paidAmount = newPaidAmount;
            invoice.outstandingAmount = newOutstanding;
            invoice.status = newOutstanding <= 0 ? "paid" : "partially_paid";

            if (newOutstanding <= 0) {
                invoice.paidAt = new Date();
                invoiceFullyPaid = true;
            }

            await invoice.save({ session });

            payment.status = "approved";
            payment.reviewedBy = adminId;
            payment.reviewedAt = new Date();
            payment.adminNote = adminNote;

            await payment.save({ session });

            if (invoiceFullyPaid) {
                await BookingCommission.updateMany(
                    {
                        invoice: invoice._id,
                        status: "invoiced"
                    },
                    {
                        $set: {
                            status: "paid",
                            paidAt: new Date()
                        }
                    },
                    { session }
                );
            }

            approvedPayment = payment;
            providerId = payment.provider;
        });

        // Remove only commission-related suspension when no overdue
        // commission invoice remains. Manual admin suspension/block
        // fields are deliberately not changed.
        const now = new Date();

        const remainingOverdueInvoice = await CommissionInvoice.exists({
            provider: providerId,
            dueDate: { $lt: now },
            outstandingAmount: { $gt: 0 },
            status: {
                $in: ["unpaid", "partially_paid", "rejected", "overdue"]
            }
        });

        let commissionSuspensionCleared = false;

        if (!remainingOverdueInvoice) {
            const providerUpdate = await Provider.updateOne(
                {
                    _id: providerId,
                    commissionSuspended: true
                },
                {
                    $set: {
                        commissionSuspended: false,
                        commissionSuspendedAt: null,
                        commissionSuspensionReason: ""
                    }
                }
            );

            commissionSuspensionCleared =
                providerUpdate.modifiedCount > 0;
        }

        try {
            await notifyProvider({
                providerId,
                title: "Commission Payment Approved",
                message:
                    `Your commission payment of LKR ${Number(
                        approvedPayment.amount
                    ).toFixed(2)} has been approved.`,
                type: "commission_payment_approved"
            });
        } catch (notificationError) {
            console.error(
                "Commission approval notification error:",
                notificationError
            );
        }

        return res.status(200).json({
            success: true,
            message: "Commission payment approved successfully.",
            payment: approvedPayment,
            invoiceFullyPaid,
            commissionSuspensionCleared
        });
    } catch (error) {
        console.error("Approve commission payment error:", error);

        const errors = {
            PAYMENT_NOT_FOUND_OR_REVIEWED: [
                404,
                "Payment not found or already reviewed."
            ],
            INVOICE_NOT_FOUND: [
                404,
                "Related commission invoice not found."
            ],
            INVALID_PAYMENT_AMOUNT: [
                400,
                "Payment amount is invalid for this invoice."
            ]
        };

        const response = errors[error.message];

        return res.status(response ? response[0] : 500).json({
            success: false,
            message: response
                ? response[1]
                : "Failed to approve commission payment."
        });
    } finally {
        await session.endSession();
    }
};

// REJECT COMMISSION PAYMENT
const rejectCommissionPayment = async (req, res) => {
    const session = await mongoose.startSession();

    try {
        const adminId = getAdminId(req);
        const { paymentId } = req.params;
        const adminNote = String(req.body.adminNote || "").trim();

        if (!mongoose.Types.ObjectId.isValid(paymentId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment ID."
            });
        }

        if (!adminNote) {
            return res.status(400).json({
                success: false,
                message: "Please provide a reason for rejecting this payment."
            });
        }

        let rejectedPayment = null;
        let providerId = null;

        await session.withTransaction(async () => {
            const payment = await CommissionPayment.findOne({
                _id: paymentId,
                status: "pending"
            }).session(session);

            if (!payment) {
                throw new Error("PAYMENT_NOT_FOUND_OR_REVIEWED");
            }

            const invoice = await CommissionInvoice.findOne({
                _id: payment.invoice,
                provider: payment.provider
            }).session(session);

            if (!invoice) {
                throw new Error("INVOICE_NOT_FOUND");
            }

            payment.status = "rejected";
            payment.reviewedBy = adminId;
            payment.reviewedAt = new Date();
            payment.adminNote = adminNote;

            await payment.save({ session });

            invoice.status = "rejected";
            invoice.adminNote = adminNote;

            await invoice.save({ session });

            rejectedPayment = payment;
            providerId = payment.provider;
        });

        try {
            await notifyProvider({
                providerId,
                title: "Commission Payment Rejected",
                message:
                    `Your commission payment was rejected. ` +
                    `Reason: ${adminNote}. Please review and submit valid payment proof.`,
                type: "commission_payment_rejected"
            });
        } catch (notificationError) {
            console.error(
                "Commission rejection notification error:",
                notificationError
            );
        }

        return res.status(200).json({
            success: true,
            message: "Commission payment rejected.",
            payment: rejectedPayment
        });
    } catch (error) {
        console.error("Reject commission payment error:", error);

        const errors = {
            PAYMENT_NOT_FOUND_OR_REVIEWED: [
                404,
                "Payment not found or already reviewed."
            ],
            INVOICE_NOT_FOUND: [
                404,
                "Related commission invoice not found."
            ]
        };

        const response = errors[error.message];

        return res.status(response ? response[0] : 500).json({
            success: false,
            message: response
                ? response[1]
                : "Failed to reject commission payment."
        });
    } finally {
        await session.endSession();
    }
};

module.exports = {
    getPendingCommissionPayments,
    getAdminCommissionInvoices,
    approveCommissionPayment,
    rejectCommissionPayment
};
