
const mongoose = require("mongoose");

const CommissionPayment = require("../models/CommissionPayment");
const CommissionInvoice = require("../models/CommissionInvoice");
const BookingCommission = require("../models/BookingCommission");
const Provider = require("../models/Provider");

const { notifyProvider } = require("../services/notificationService");

// ========================================
// HELPERS
// ========================================

const getAdminId = (req) =>
    req.user?.id || req.user?._id || req.user?.userId;

const toCents = (value) =>
    Math.round((Number(value || 0) + Number.EPSILON) * 100);

const fromCents = (value) => value / 100;

const getCommissionOutstandingCents = (commission) => {
    if (
        commission.outstandingAmount !== undefined &&
        commission.outstandingAmount !== null
    ) {
        return Math.max(0, toCents(commission.outstandingAmount));
    }

    return Math.max(
        0,
        toCents(commission.commissionAmount) -
        toCents(commission.paidAmount || 0)
    );
};

const getCommissionPaidCents = (commission) => {
    if (
        commission.paidAmount !== undefined &&
        commission.paidAmount !== null
    ) {
        return Math.max(0, toCents(commission.paidAmount));
    }

    return Math.max(
        0,
        toCents(commission.commissionAmount) -
        getCommissionOutstandingCents(commission)
    );
};

const getInvoiceStatusAfterPayment = (invoice, now) => {
    const outstandingCents = toCents(invoice.outstandingAmount);

    if (outstandingCents <= 0) {
        return "paid";
    }

    if (
        invoice.dueDate &&
        new Date(invoice.dueDate) < now
    ) {
        return "overdue";
    }

    if (toCents(invoice.paidAmount) > 0) {
        return "partially_paid";
    }

    return "unpaid";
};

/**
 * Allocate an approved bank-transfer payment to BookingCommission.
 *
 * invoice scope:
 *   Allocates to all outstanding services in FIFO order.
 *
 * service scope:
 *   Allocates only to the selected service.
 *
 * weekly scope:
 *   Allocates only to the selected weekly services.
 *
 * Supports partial payments.
 * Must be called inside a MongoDB transaction.
 */
const allocateCommissionPayment = async ({
    invoice,
    payment,
    session
}) => {
    let commissions;

    if (
        payment.paymentScope === "service" ||
        payment.paymentScope === "weekly"
    ) {
        const commissionIds = payment.bookingCommissions || [];

        if (!commissionIds.length) {
            throw new Error("COMMISSION_RECORDS_MISSING");
        }

        commissions = await BookingCommission.find({
            _id: { $in: commissionIds },
            provider: payment.provider,
            invoice: invoice._id,
            status: { $in: ["invoiced", "partially_paid"] }
        })
            .sort({ confirmedAt: 1, _id: 1 })
            .session(session);

        if (commissions.length !== commissionIds.length) {
            throw new Error("COMMISSION_RECORDS_MISSING");
        }
    } else {
        // Invoice-level payments allocate across all outstanding
        // commissions in FIFO order.
        commissions = await BookingCommission.find({
            invoice: invoice._id,
            provider: payment.provider,
            status: { $in: ["invoiced", "partially_paid"] }
        })
            .sort({ confirmedAt: 1, _id: 1 })
            .session(session);
    }

    const totalSelectedOutstandingCents = commissions.reduce(
        (total, commission) =>
            total + getCommissionOutstandingCents(commission),
        0
    );

    const paymentAmountCents = toCents(payment.amount);

    if (
        totalSelectedOutstandingCents <= 0 ||
        paymentAmountCents <= 0 ||
        paymentAmountCents > totalSelectedOutstandingCents
    ) {
        throw new Error("INVALID_COMMISSION_PAYMENT_AMOUNT");
    }

    // For invoice-level payments, the service balances must
    // reconcile with the invoice outstanding balance.
    if (payment.paymentScope === "invoice") {
        if (
            totalSelectedOutstandingCents !==
            toCents(invoice.outstandingAmount)
        ) {
            throw new Error("COMMISSION_BALANCE_MISMATCH");
        }
    }

    let remainingPaymentCents = paymentAmountCents;
    const now = new Date();

    for (const commission of commissions) {
        if (remainingPaymentCents <= 0) {
            break;
        }

        const currentOutstandingCents =
            getCommissionOutstandingCents(commission);

        if (currentOutstandingCents <= 0) {
            continue;
        }

        const allocatedCents = Math.min(
            currentOutstandingCents,
            remainingPaymentCents
        );

        const newPaidCents =
            getCommissionPaidCents(commission) + allocatedCents;

        const newOutstandingCents =
            currentOutstandingCents - allocatedCents;

        commission.paidAmount = fromCents(newPaidCents);
        commission.outstandingAmount =
            fromCents(newOutstandingCents);

        commission.status =
            newOutstandingCents === 0
                ? "paid"
                : "partially_paid";

        if (newOutstandingCents === 0) {
            commission.paidAt = now;
        } else {
            commission.paidAt = null;
        }

        await commission.save({ session });

        remainingPaymentCents -= allocatedCents;
    }

    if (remainingPaymentCents > 0) {
        throw new Error("COMMISSION_ALLOCATION_FAILED");
    }
};

// ========================================
// GET PENDING COMMISSION PAYMENTS
// ========================================

const getPendingCommissionPayments = async (req, res) => {
    try {
        const payments = await CommissionPayment.find({
            status: "pending",
            paymentMethod: { $ne: "payhere" }
        })
            .populate("provider", "name phone email")
            .populate(
                "invoice",
                "invoiceNumber totalCommission paidAmount outstandingAmount dueDate status"
            )
            .populate(
                "bookingCommissions",
                "commissionAmount paidAmount outstandingAmount status confirmedAt"
            )
            .sort({ submittedAt: 1 });

        return res.status(200).json({
            success: true,
            count: payments.length,
            payments
        });

    } catch (error) {
        console.error(
            "Get pending commission payments error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve pending commission payments."
        });
    }
};

// ========================================
// GET COMMISSION INVOICES
// ========================================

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
        console.error(
            "Get admin commission invoices error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve commission invoices."
        });
    }
};

// ========================================
// APPROVE COMMISSION PAYMENT
// ========================================

const approveCommissionPayment = async (req, res) => {
    let session;

    try {
        const adminId = getAdminId(req);
        const { paymentId } = req.params;

        const adminNote = String(
            req.body.adminNote || ""
        ).trim();

        if (!mongoose.Types.ObjectId.isValid(paymentId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment ID."
            });
        }

        if (!mongoose.Types.ObjectId.isValid(adminId)) {
            return res.status(401).json({
                success: false,
                message: "Invalid admin account."
            });
        }

        session = await mongoose.startSession();

        let approvedPayment = null;
        let invoiceFullyPaid = false;
        let commissionSuspensionCleared = false;
        let providerId = null;

        await session.withTransaction(async () => {
            // Only pending manual payments can be approved here.
            // PayHere payments are automatically processed by callback.
            const payment = await CommissionPayment.findOne({
                _id: paymentId,
                status: "pending",
                paymentMethod: { $ne: "payhere" }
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

            const outstandingCents =
                toCents(invoice.outstandingAmount);

            const paymentAmountCents =
                toCents(payment.amount);

            if (
                outstandingCents <= 0 ||
                paymentAmountCents <= 0 ||
                paymentAmountCents > outstandingCents
            ) {
                throw new Error("INVALID_PAYMENT_AMOUNT");
            }

            // Update BookingCommission balances first.
            // This also validates the selected payment scope.
            await allocateCommissionPayment({
                invoice,
                payment,
                session
            });

            const now = new Date();

            const newPaidCents =
                toCents(invoice.paidAmount) +
                paymentAmountCents;

            const newOutstandingCents =
                outstandingCents - paymentAmountCents;

            invoice.paidAmount = fromCents(newPaidCents);
            invoice.outstandingAmount =
                fromCents(newOutstandingCents);

            invoiceFullyPaid = newOutstandingCents === 0;

            if (invoiceFullyPaid) {
                invoice.status = "paid";
                invoice.paidAt = now;
            } else {
                invoice.status =
                    invoice.dueDate &&
                    new Date(invoice.dueDate) < now
                        ? "overdue"
                        : "partially_paid";

                invoice.paidAt = null;
            }

            // Approve manual bank transfer.
            payment.status = "approved";
            payment.reviewedBy = adminId;
            payment.reviewedAt = now;
            payment.adminNote = adminNote;

            await payment.save({ session });

            // Clear current invoice submission details.
            // Payment history is preserved in CommissionPayment.
            invoice.paymentSubmittedAt = null;
            invoice.paymentReference = null;
            invoice.paymentProof = null;
            invoice.verifiedBy = adminId;
            invoice.verifiedAt = now;

            await invoice.save({ session });

            providerId = payment.provider;
            approvedPayment = payment;

            // Clear commission suspension only if ALL invoices
            // belonging to this provider have been settled.
            const remainingOutstandingInvoice =
                await CommissionInvoice.findOne({
                    provider: providerId,
                    outstandingAmount: { $gt: 0 }
                })
                    .select("_id")
                    .session(session)
                    .lean();

            if (!remainingOutstandingInvoice) {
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
                    },
                    { session }
                );

                commissionSuspensionCleared =
                    providerUpdate.modifiedCount > 0;
            }
        });

        // Notify only after transaction commits.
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
        console.error(
            "Approve commission payment error:",
            error
        );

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
            ],
            INVALID_COMMISSION_PAYMENT_AMOUNT: [
                400,
                "Payment amount exceeds the selected service commission balance."
            ],
            COMMISSION_RECORDS_MISSING: [
                400,
                "Related service commission records were not found."
            ],
            COMMISSION_BALANCE_MISMATCH: [
                400,
                "Invoice and service commission balances do not match. Please check the commission records."
            ],
            COMMISSION_ALLOCATION_FAILED: [
                400,
                "Unable to allocate the approved payment to service commissions."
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
        if (session) {
            await session.endSession();
        }
    }
};

// ========================================
// REJECT COMMISSION PAYMENT
// ========================================

const rejectCommissionPayment = async (req, res) => {
    let session;

    try {
        const adminId = getAdminId(req);
        const { paymentId } = req.params;

        const adminNote = String(
            req.body.adminNote || ""
        ).trim();

        if (!mongoose.Types.ObjectId.isValid(paymentId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment ID."
            });
        }

        if (!mongoose.Types.ObjectId.isValid(adminId)) {
            return res.status(401).json({
                success: false,
                message: "Invalid admin account."
            });
        }

        if (!adminNote) {
            return res.status(400).json({
                success: false,
                message:
                    "Please provide a reason for rejecting this payment."
            });
        }

        session = await mongoose.startSession();

        let rejectedPayment = null;
        let providerId = null;

        await session.withTransaction(async () => {
            // PayHere payments cannot be manually rejected here.
            const payment = await CommissionPayment.findOne({
                _id: paymentId,
                status: "pending",
                paymentMethod: { $ne: "payhere" }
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

            const now = new Date();

            payment.status = "rejected";
            payment.reviewedBy = adminId;
            payment.reviewedAt = now;
            payment.adminNote = adminNote;

            await payment.save({ session });

            // Restore invoice status based on its actual balance.
            const hasPaidAmount =
                toCents(invoice.paidAmount) > 0;

            const hasOutstanding =
                toCents(invoice.outstandingAmount) > 0;

            if (!hasOutstanding) {
                invoice.status = "paid";
            } else if (
                invoice.dueDate &&
                new Date(invoice.dueDate) < now
            ) {
                invoice.status = "overdue";
            } else if (hasPaidAmount) {
                invoice.status = "partially_paid";
            } else {
                invoice.status = "rejected";
            }

            // Clear the rejected submission details.
            // The rejected payment and its proof remain in history.
            invoice.paymentSubmittedAt = null;
            invoice.paymentReference = null;
            invoice.paymentProof = null;
            invoice.adminNote = adminNote;
            invoice.verifiedBy = null;
            invoice.verifiedAt = null;

            await invoice.save({ session });

            rejectedPayment = payment;
            providerId = payment.provider;
        });

        // Notify after transaction commits.
        try {
            await notifyProvider({
                providerId,
                title: "Commission Payment Rejected",
                message:
                    `Your commission payment was rejected. Reason: ${adminNote}. Please review and submit valid payment proof.`,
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
        console.error(
            "Reject commission payment error:",
            error
        );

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
        if (session) {
            await session.endSession();
        }
    }
};

// ========================================
// EXPORTS
// ========================================

module.exports = {
    getPendingCommissionPayments,
    getAdminCommissionInvoices,
    approveCommissionPayment,
    rejectCommissionPayment
};
