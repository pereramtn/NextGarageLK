const mongoose = require("mongoose");

const CommissionInvoice = require("../models/CommissionInvoice");
const CommissionPayment = require("../models/CommissionPayment");
const BookingCommission = require("../models/BookingCommission");
const Provider = require("../models/Provider");

// ========================================
// COMMON HELPERS
// ========================================

const getProviderId = (req) => {
    return req.user?.id || req.user?._id || req.user?.userId;
};

const isValidProvider = (providerId) => {
    return (
        providerId &&
        mongoose.Types.ObjectId.isValid(providerId)
    );
};

const roundMoney = (value) => {
    return Math.round(
        (Number(value || 0) + Number.EPSILON) * 100
    ) / 100;
};

const toCents = (value) => {
    return Math.round(
        (Number(value || 0) + Number.EPSILON) * 100
    );
};

// Return reliable paid/outstanding values for a commission.
// Supports older records where one of these fields may be missing.
const getCommissionBalances = (commission) => {
    const commissionAmount = roundMoney(
        commission.commissionAmount
    );

    let paidAmount = commission.paidAmount !== undefined &&
        commission.paidAmount !== null
        ? roundMoney(commission.paidAmount)
        : null;

    let outstandingAmount =
        commission.outstandingAmount !== undefined &&
        commission.outstandingAmount !== null
            ? roundMoney(commission.outstandingAmount)
            : null;

    if (commission.status === "paid") {
        paidAmount = commissionAmount;
        outstandingAmount = 0;
    } else {
        if (paidAmount === null && outstandingAmount !== null) {
            paidAmount = roundMoney(
                commissionAmount - outstandingAmount
            );
        }

        if (outstandingAmount === null && paidAmount !== null) {
            outstandingAmount = roundMoney(
                commissionAmount - paidAmount
            );
        }

        if (paidAmount === null) {
            paidAmount = 0;
        }

        if (outstandingAmount === null) {
            outstandingAmount = commissionAmount - paidAmount;
        }
    }

    paidAmount = Math.max(
        0,
        Math.min(commissionAmount, roundMoney(paidAmount))
    );

    outstandingAmount = Math.max(
        0,
        Math.min(
            commissionAmount,
            roundMoney(outstandingAmount)
        )
    );

    // Avoid small rounding differences.
    if (toCents(paidAmount + outstandingAmount) !== toCents(commissionAmount)) {
        outstandingAmount = roundMoney(
            commissionAmount - paidAmount
        );
    }

    return {
        commissionAmount,
        paidAmount,
        outstandingAmount
    };
};

const getEffectiveCommissionStatus = (
    commission,
    outstandingAmount,
    paidAmount
) => {
    if (outstandingAmount <= 0) {
        return "paid";
    }

    if (paidAmount > 0) {
        return "partially_paid";
    }

    if (commission.status === "unbilled" || !commission.invoice) {
        return "unbilled";
    }

    return "invoiced";
};

// ========================================
// GET PROVIDER COMMISSION INVOICES
// ========================================

const getMyCommissionInvoices = async (req, res) => {
    try {
        const providerId = getProviderId(req);

        if (!isValidProvider(providerId)) {
            return res.status(401).json({
                success: false,
                message: "Invalid provider authentication."
            });
        }

        const invoices = await CommissionInvoice.find({
            provider: providerId
        })
            .sort({ issuedAt: -1, createdAt: -1 })
            .select("-__v")
            .lean();

        const summary = invoices.reduce(
            (result, invoice) => {
                result.totalInvoices += 1;

                result.totalCommission += Number(
                    invoice.totalCommission || 0
                );

                result.totalPaid += Number(
                    invoice.paidAmount || 0
                );

                result.totalOutstanding += Number(
                    invoice.outstandingAmount || 0
                );

                if (invoice.status === "overdue") {
                    result.overdueInvoices += 1;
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

        summary.totalCommission = roundMoney(
            summary.totalCommission
        );

        summary.totalPaid = roundMoney(
            summary.totalPaid
        );

        summary.totalOutstanding = roundMoney(
            summary.totalOutstanding
        );

        return res.status(200).json({
            success: true,
            summary,
            invoices
        });

    } catch (error) {
        console.error(
            "Get provider commission invoices error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve commission invoices."
        });
    }
};

// ========================================
// GET PROVIDER SERVICE COMMISSIONS
// ========================================

const getMyCommissionServices = async (req, res) => {
    try {
        const providerId = getProviderId(req);

        if (!isValidProvider(providerId)) {
            return res.status(401).json({
                success: false,
                message: "Invalid provider authentication."
            });
        }

        const commissions = await BookingCommission.find({
            provider: providerId,
            status: {
                $in: [
                    "unbilled",
                    "invoiced",
                    "partially_paid",
                    "paid"
                ]
            }
        })
            .populate({
                path: "booking",
                select: [
                    "bookingNumber",
                    "service",
                    "finalPrice",
                    "status",
                    "completedAt",
                    "serviceFinishedAt",
                    "priceConfirmedAt"
                ].join(" "),
                populate: {
                    path: "service",
                    select: "name serviceName title"
                }
            })
            .populate({
                path: "invoice",
                select: [
                    "invoiceNumber",
                    "periodStart",
                    "periodEnd",
                    "totalCommission",
                    "paidAmount",
                    "outstandingAmount",
                    "status",
                    "dueDate"
                ].join(" ")
            })
            .sort({ confirmedAt: -1, createdAt: -1 })
            .lean();

        const services = commissions.map((commission) => {
            const booking = commission.booking || {};
            const service = booking.service || {};
            const invoice = commission.invoice || null;

            const balances = getCommissionBalances(commission);

            const effectiveStatus = getEffectiveCommissionStatus(
                commission,
                balances.outstandingAmount,
                balances.paidAmount
            );

            const hasInvoice = Boolean(invoice?._id);

            const paymentAvailable =
                hasInvoice &&
                balances.outstandingAmount > 0 &&
                ["invoiced", "partially_paid"].includes(
                    effectiveStatus
                );

            return {
                _id: commission._id,

                bookingId: booking._id || commission.booking,

                bookingNumber:
                    booking.bookingNumber || "N/A",

                serviceName:
                    service.name ||
                    service.serviceName ||
                    service.title ||
                    "Garage Service",

                servicePrice: roundMoney(
                    commission.servicePrice
                ),

                commissionRate: Number(
                    commission.commissionRate || 0
                ),

                // Commission amounts
                commissionAmount: balances.commissionAmount,
                paidAmount: balances.paidAmount,
                outstandingAmount: balances.outstandingAmount,

                // Status
                status: effectiveStatus,

                paymentStatus:
                    effectiveStatus === "paid"
                        ? "paid"
                        : effectiveStatus === "unbilled"
                            ? "not_invoiced"
                            : balances.paidAmount > 0
                                ? "partially_paid"
                                : "unpaid",

                paymentAvailable,

                // Booking information
                bookingStatus: booking.status || null,

                confirmedAt: commission.confirmedAt || null,

                paidAt: commission.paidAt || null,

                // Invoice information
                invoice: invoice
                    ? {
                        _id: invoice._id,
                        invoiceNumber:
                            invoice.invoiceNumber || "",
                        periodStart:
                            invoice.periodStart || null,
                        periodEnd:
                            invoice.periodEnd || null,
                        totalCommission: roundMoney(
                            invoice.totalCommission
                        ),
                        paidAmount: roundMoney(
                            invoice.paidAmount
                        ),
                        outstandingAmount: roundMoney(
                            invoice.outstandingAmount
                        ),
                        dueDate: invoice.dueDate || null,
                        status: invoice.status || ""
                    }
                    : null,

                // Convenient field for frontend
                invoiceId: invoice?._id || null
            };
        });

        const summary = services.reduce(
            (result, service) => {
                result.totalServices += 1;

                result.totalCommission +=
                    service.commissionAmount;

                result.totalPaid += service.paidAmount;

                result.totalOutstanding +=
                    service.outstandingAmount;

                if (service.status === "paid") {
                    result.paidServices += 1;
                }

                if (
                    service.status === "invoiced" ||
                    service.status === "partially_paid"
                ) {
                    result.unpaidServices += 1;
                }

                if (service.status === "unbilled") {
                    result.unbilledServices += 1;

                    result.unbilledCommission +=
                        service.outstandingAmount;
                }

                if (service.paymentAvailable) {
                    result.payableServices += 1;
                }

                return result;
            },
            {
                totalServices: 0,
                paidServices: 0,
                unpaidServices: 0,
                unbilledServices: 0,
                payableServices: 0,
                totalCommission: 0,
                totalPaid: 0,
                totalOutstanding: 0,
                unbilledCommission: 0
            }
        );

        summary.totalCommission = roundMoney(
            summary.totalCommission
        );

        summary.totalPaid = roundMoney(
            summary.totalPaid
        );

        summary.totalOutstanding = roundMoney(
            summary.totalOutstanding
        );

        summary.unbilledCommission = roundMoney(
            summary.unbilledCommission
        );

        return res.status(200).json({
            success: true,
            summary,
            count: services.length,
            services
        });

    } catch (error) {
        console.error(
            "Get provider commission services error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve service commissions."
        });
    }
};

// ========================================
// GET SINGLE COMMISSION INVOICE DETAILS
// ========================================

const getMyCommissionInvoiceDetails = async (req, res) => {
    try {
        const providerId = getProviderId(req);
        const { invoiceId } = req.params;

        if (!isValidProvider(providerId)) {
            return res.status(401).json({
                success: false,
                message: "Invalid provider authentication."
            });
        }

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
                select: [
                    "bookingNumber",
                    "service",
                    "finalPrice",
                    "status",
                    "completedAt",
                    "serviceFinishedAt"
                ].join(" "),
                populate: {
                    path: "service",
                    select: "name serviceName title"
                }
            })
            .select("-__v")
            .lean();

        if (!invoice) {
            return res.status(404).json({
                success: false,
                message: "Commission invoice not found."
            });
        }

        const [payments, commissions] = await Promise.all([
            CommissionPayment.find({
                invoice: invoice._id,
                provider: providerId
            })
                .sort({ submittedAt: -1, createdAt: -1 })
                .select("-__v")
                .lean(),

            BookingCommission.find({
                invoice: invoice._id,
                provider: providerId
            })
                .populate({
                    path: "booking",
                    select: "bookingNumber service finalPrice completedAt",
                    populate: {
                        path: "service",
                        select: "name serviceName title"
                    }
                })
                .sort({ confirmedAt: -1, createdAt: -1 })
                .lean()
        ]);

        const commissionDetails = commissions.map(
            (commission) => {
                const booking = commission.booking || {};
                const service = booking.service || {};

                const balances = getCommissionBalances(
                    commission
                );

                return {
                    ...commission,

                    bookingNumber:
                        booking.bookingNumber || "N/A",

                    serviceName:
                        service.name ||
                        service.serviceName ||
                        service.title ||
                        "Garage Service",

                    commissionAmount:
                        balances.commissionAmount,

                    paidAmount:
                        balances.paidAmount,

                    outstandingAmount:
                        balances.outstandingAmount,

                    status: getEffectiveCommissionStatus(
                        commission,
                        balances.outstandingAmount,
                        balances.paidAmount
                    )
                };
            }
        );

        const pendingPayment = payments.some(
            (payment) => payment.status === "pending"
        );

        return res.status(200).json({
            success: true,
            invoice,
            payments,
            commissions: commissionDetails,
            hasPendingPayment: pendingPayment
        });

    } catch (error) {
        console.error(
            "Get commission invoice details error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve invoice details."
        });
    }
};

// ========================================
// SUBMIT BANK TRANSFER PAYMENT PROOF
// ========================================

const submitCommissionPayment = async (req, res) => {
    let session;

    try {
        const providerId = getProviderId(req);
        const { invoiceId } = req.params;

        const {
            amount,
            paymentMethod,
            paymentReference
        } = req.body;

        if (!isValidProvider(providerId)) {
            return res.status(401).json({
                success: false,
                message: "Invalid provider authentication."
            });
        }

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

        const reference = String(
            paymentReference || ""
        ).trim();

        if (
            !Number.isFinite(paymentAmount) ||
            paymentAmount <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid payment amount."
            });
        }

        if (
            !["bank_transfer", "other"].includes(paymentMethod)
        ) {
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

        const provider = await Provider.findById(providerId)
            .select("_id");

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider account not found."
            });
        }

        session = await mongoose.startSession();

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
                ![
                    "unpaid",
                    "partially_paid",
                    "overdue",
                    "rejected"
                ].includes(invoice.status)
            ) {
                throw new Error("INVOICE_NOT_AVAILABLE");
            }

            const outstandingCents = toCents(
                invoice.outstandingAmount
            );

            const paymentAmountCents = toCents(
                paymentAmount
            );

            if (outstandingCents <= 0) {
                throw new Error("NO_OUTSTANDING_AMOUNT");
            }

            if (
                paymentAmountCents <= 0 ||
                paymentAmountCents > outstandingCents
            ) {
                throw new Error("PAYMENT_EXCEEDS_OUTSTANDING");
            }

            const existingPendingPayment =
                await CommissionPayment.findOne({
                    invoice: invoice._id,
                    provider: providerId,
                    status: "pending"
                }).session(session);

            if (existingPendingPayment) {
                throw new Error("PENDING_PAYMENT_EXISTS");
            }

            const payment = await CommissionPayment.create(
                [
                    {
                        invoice: invoice._id,
                        provider: providerId,

                        paymentScope: "invoice",

                        bookingCommissions: [],

                        amount: paymentAmountCents / 100,

                        paymentMethod,

                        paymentReference: reference,

                        paymentProof:
                            `/uploads/${req.file.filename}`,

                        status: "pending",

                        submittedAt: new Date()
                    }
                ],
                { session }
            );

            const updatedInvoice =
                await CommissionInvoice.updateOne(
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
                            paymentProof:
                                `/uploads/${req.file.filename}`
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
            message:
                "Payment proof submitted successfully. Waiting for admin verification.",
            payment: createdPayment
        });

    } catch (error) {
        console.error(
            "Submit commission payment error:",
            error
        );

        const errorResponses = {
            INVOICE_NOT_FOUND: [
                404,
                "Commission invoice not found."
            ],

            INVOICE_NOT_AVAILABLE: [
                400,
                "This invoice is not available for payment submission."
            ],

            NO_OUTSTANDING_AMOUNT: [
                400,
                "This invoice has no outstanding amount."
            ],

            PAYMENT_EXCEEDS_OUTSTANDING: [
                400,
                "Payment amount cannot exceed the outstanding amount."
            ],

            PENDING_PAYMENT_EXISTS: [
                409,
                "A payment for this invoice is already waiting for admin verification."
            ],

            INVOICE_UPDATE_FAILED: [
                409,
                "Invoice could not be updated. Please try again."
            ]
        };

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message:
                    "A payment for this invoice is already waiting for admin verification."
            });
        }

        const errorResponse = errorResponses[error.message];

        return res.status(
            errorResponse ? errorResponse[0] : 500
        ).json({
            success: false,
            message: errorResponse
                ? errorResponse[1]
                : "Failed to submit commission payment."
        });

    } finally {
        if (session) {
            await session.endSession();
        }
    }
};

// ========================================
// EXPORT CONTROLLERS
// ========================================

module.exports = {
    getMyCommissionInvoices,
    getMyCommissionServices,
    getMyCommissionInvoiceDetails,
    submitCommissionPayment
};