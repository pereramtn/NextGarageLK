
const crypto = require("crypto");
const mongoose = require("mongoose");

const CommissionPayment = require("../models/CommissionPayment");
const CommissionInvoice = require("../models/CommissionInvoice");
const BookingCommission = require("../models/BookingCommission");
const Provider = require("../models/Provider");

const { notifyProvider } = require("../services/notificationService");

// ========================================
// HELPERS
// ========================================

const getProviderId = (req) =>
    req.user?.id || req.user?._id || req.user?.userId;

// ========================================
// EXTRACT CITY FROM PROVIDER ADDRESS
// ========================================

const getProviderCity = (provider) => {
    const address = provider.businessAddress;

    // Support structured address objects
    if (address && typeof address === "object") {
        const city =
            address.city ||
            address.town ||
            address.locality ||
            address.suburb ||
            address.district;

        if (city) {
            return String(city).trim();
        }
    }

    // Support a separate provider city field
    if (provider.city) {
        return String(provider.city).trim();
    }

    // Support string addresses:
    // Example: No. 25, Main Street, Biyagama, Gampaha, Sri Lanka
    if (typeof address === "string") {
        const parts = address
            .split(",")
            .map((part) => part.trim())
            .filter(Boolean);

        const ignoredParts = [
            "sri lanka",
            "western province",
            "central province",
            "southern province",
            "northern province",
            "eastern province",
            "north western province",
            "north central province",
            "uva province",
            "sabaragamuwa province"
        ];

        const candidates = parts.filter((part) => {
            const normalized = part.toLowerCase();

            return (
                !ignoredParts.includes(normalized) &&
                !/^\d{4,6}$/.test(normalized) &&
                !/^sri lanka$/i.test(normalized)
            );
        });

        if (candidates.length >= 2) {
            return candidates[candidates.length - 2];
        }

        if (candidates.length === 1) {
            return candidates[0];
        }
    }

    return "";
};

const toCents = (value) => {
    const number = Number(value ?? 0);

    if (!Number.isFinite(number)) {
        throw new Error("INVALID_MONEY_VALUE");
    }

    return Math.round(
        (number + Number.EPSILON) * 100
    );
};

const fromCents = (value) =>
    Number((value / 100).toFixed(2));

const md5 = (value) =>
    crypto
        .createHash("md5")
        .update(String(value))
        .digest("hex")
        .toUpperCase();

const getPayHereConfig = () => {
    const merchantId = process.env.PAYHERE_MERCHANT_ID;
    const merchantSecret = process.env.PAYHERE_MERCHANT_SECRET;

    if (!merchantId || !merchantSecret) {
        throw new Error("PAYHERE_CONFIG_MISSING");
    }

    return {
        merchantId,
        merchantSecret,
        actionUrl:
            String(process.env.PAYHERE_SANDBOX).toLowerCase() === "true"
                ? "https://sandbox.payhere.lk/pay/checkout"
                : "https://www.payhere.lk/pay/checkout"
    };
};

// ========================================
// COMMISSION BALANCE HELPERS
// ========================================

const getCommissionOutstandingCents = (commission) => {
    if (
        commission.outstandingAmount !== undefined &&
        commission.outstandingAmount !== null
    ) {
        return Math.max(
            0,
            toCents(commission.outstandingAmount)
        );
    }

    const totalCents = toCents(
        commission.commissionAmount
    );

    const paidCents = toCents(
        commission.paidAmount || 0
    );

    return Math.max(0, totalCents - paidCents);
};

const getCommissionPaidCents = (commission) => {
    if (
        commission.paidAmount !== undefined &&
        commission.paidAmount !== null
    ) {
        return Math.max(
            0,
            toCents(commission.paidAmount)
        );
    }

    return Math.max(
        0,
        toCents(commission.commissionAmount) -
        getCommissionOutstandingCents(commission)
    );
};

const getCommissionStatus = (outstandingCents) =>
    outstandingCents <= 0
        ? "paid"
        : "partially_paid";

// ========================================
// GET INVOICE COMMISSIONS
// ========================================

const getInvoiceCommissions = async ({
    invoiceId,
    providerId,
    session
}) => {
    let query = BookingCommission.find({
        invoice: invoiceId,
        provider: providerId,
        status: { $ne: "cancelled" }
    }).sort({
        confirmedAt: 1,
        _id: 1
    });

    if (session) {
        query = query.session(session);
    }

    return query;
};

// ========================================
// VALIDATE INVOICE COMMISSION BALANCES
// ========================================

const validateInvoiceCommissionBalances = async ({
    invoice,
    providerId,
    session
}) => {
    const commissions = await getInvoiceCommissions({
        invoiceId: invoice._id,
        providerId,
        session
    });

    let totalOutstandingCents = 0;

    for (const commission of commissions) {
        const outstandingCents =
            getCommissionOutstandingCents(commission);

        if (outstandingCents > 0) {
            if (
                !["invoiced", "partially_paid"].includes(
                    commission.status
                )
            ) {
                throw new Error("COMMISSION_NOT_PAYABLE");
            }
        }

        totalOutstandingCents += outstandingCents;
    }

    if (
        totalOutstandingCents !==
        toCents(invoice.outstandingAmount)
    ) {
        throw new Error("COMMISSION_BALANCE_MISMATCH");
    }

    return commissions;
};

// ========================================
// ALLOCATE COMMISSION PAYMENT
// ========================================

const allocateCommissionPayment = async ({
    invoice,
    payment,
    session
}) => {
    const allCommissions =
        await validateInvoiceCommissionBalances({
            invoice,
            providerId: payment.provider,
            session
        });

    let commissions = [];

    // SERVICE / WEEKLY PAYMENT

    if (
        payment.paymentScope === "service" ||
        payment.paymentScope === "weekly"
    ) {
        const commissionIds =
            payment.bookingCommissions || [];

        if (!commissionIds.length) {
            throw new Error("COMMISSION_RECORDS_MISSING");
        }

        commissions = allCommissions.filter(
            (commission) =>
                commissionIds.some(
                    (id) => String(id) === String(commission._id)
                )
        );

        if (
            commissions.length !== commissionIds.length
        ) {
            throw new Error("COMMISSION_RECORDS_MISSING");
        }

        if (
            commissions.some(
                (commission) =>
                    !["invoiced", "partially_paid"].includes(
                        commission.status
                    )
            )
        ) {
            throw new Error("COMMISSION_NOT_PAYABLE");
        }

        const selectedOutstandingCents =
            commissions.reduce(
                (total, commission) =>
                    total +
                    getCommissionOutstandingCents(commission),
                0
            );

        if (
            selectedOutstandingCents !==
            toCents(payment.amount)
        ) {
            throw new Error("COMMISSION_AMOUNT_MISMATCH");
        }
    }

    // FULL / PARTIAL INVOICE PAYMENT

    else if (payment.paymentScope === "invoice") {
        commissions = allCommissions.filter(
            (commission) =>
                ["invoiced", "partially_paid"].includes(
                    commission.status
                ) &&
                getCommissionOutstandingCents(commission) > 0
        );
    } else {
        throw new Error("INVALID_PAYMENT_SCOPE");
    }

    let remainingPaymentCents =
        toCents(payment.amount);

    const now = new Date();

    for (const commission of commissions) {
        if (remainingPaymentCents <= 0) {
            break;
        }

        const commissionOutstandingCents =
            getCommissionOutstandingCents(commission);

        if (commissionOutstandingCents <= 0) {
            continue;
        }

        const amountToAllocateCents = Math.min(
            commissionOutstandingCents,
            remainingPaymentCents
        );

        const newPaidCents =
            getCommissionPaidCents(commission) +
            amountToAllocateCents;

        const newOutstandingCents =
            commissionOutstandingCents -
            amountToAllocateCents;

        commission.paidAmount =
            fromCents(newPaidCents);

        commission.outstandingAmount =
            fromCents(newOutstandingCents);

        commission.status =
            getCommissionStatus(newOutstandingCents);

        commission.paidAt =
            newOutstandingCents === 0 ? now : null;

        await commission.save({ session });

        remainingPaymentCents -=
            amountToAllocateCents;
    }

    if (remainingPaymentCents > 0) {
        throw new Error("COMMISSION_ALLOCATION_FAILED");
    }
};

// ========================================
// CLEAR PROVIDER COMMISSION SUSPENSION
// ========================================

const clearCommissionSuspensionIfSettled = async ({
    providerId,
    session
}) => {
    const outstandingInvoice =
        await CommissionInvoice.findOne({
            provider: providerId,
            outstandingAmount: { $gt: 0 }
        })
            .select("_id")
            .session(session)
            .lean();

    if (!outstandingInvoice) {
        await Provider.updateOne(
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

        return true;
    }

    return false;
};

// ========================================
// CREATE PAYHERE CHECKOUT
// ========================================

const createCommissionCheckout = async (req, res) => {
    try {
        const providerId = getProviderId(req);
        const { invoiceId } = req.params;

        const body = req.body || {};

        const paymentScope = String(
            body.paymentScope || "invoice"
        ).toLowerCase();

        const commissionId = body.commissionId;

        // VALIDATION

        if (!mongoose.isValidObjectId(providerId)) {
            return res.status(401).json({
                success: false,
                message: "Invalid provider account."
            });
        }

        if (!mongoose.isValidObjectId(invoiceId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid commission invoice ID."
            });
        }

        if (
            !["invoice", "service", "weekly"].includes(
                paymentScope
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment scope."
            });
        }

        if (
            paymentScope === "service" &&
            !mongoose.isValidObjectId(commissionId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid service commission ID."
            });
        }

        if (
            paymentScope !== "service" &&
            commissionId
        ) {
            return res.status(400).json({
                success: false,
                message:
                    "A commission ID is only required for individual payments."
            });
        }

        const config = getPayHereConfig();

        // FETCH PROVIDER AND INVOICE

        const [provider, invoice] = await Promise.all([
            Provider.findById(providerId).select(
    "name email phone businessAddress city"
),

            CommissionInvoice.findOne({
                _id: invoiceId,
                provider: providerId
            })
        ]);

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider account not found."
            });
        }

        if (!invoice) {
            return res.status(404).json({
                success: false,
                message: "Commission invoice not found."
            });
        }

        const invoiceOutstandingCents =
            toCents(invoice.outstandingAmount);

        if (
            invoiceOutstandingCents <= 0 ||
            invoice.status === "paid"
        ) {
            return res.status(400).json({
                success: false,
                message:
                    "This invoice has no outstanding payment."
            });
        }

        // VALIDATE CITY

        // ========================================
// GET CITY FROM PROVIDER PROFILE
// ========================================

const city = getProviderCity(provider);

if (!city || city.length > 100) {
    return res.status(400).json({
        success: false,
        message:
            "Your provider business address does not contain a valid city. Please update your business address in your provider profile."
    });
}
        // PROVIDER DETAILS

        const nameParts = String(provider.name || "")
            .trim()
            .split(/\s+/)
            .filter(Boolean);

        const firstName = nameParts[0] || "";

        const lastName =
            nameParts.slice(1).join(" ") || firstName;

        const address = String(
            provider.businessAddress || ""
        ).trim();

        const email = String(provider.email || "").trim();
        const phone = String(provider.phone || "").trim();

        if (!firstName || !address || !email || !phone) {
            return res.status(400).json({
                success: false,
                message:
                    "Please complete your provider name, business address, email and phone number before making a PayHere payment."
            });
        }

        // URL CONFIGURATION

        const clientUrl = String(
            process.env.CLIENT_URL || ""
        )
            .split(",")[0]
            .trim()
            .replace(/\/+$/, "");

        const serverUrl = String(
            process.env.SERVER_URL || ""
        )
            .trim()
            .replace(/\/+$/, "");

        if (!clientUrl || !serverUrl) {
            return res.status(500).json({
                success: false,
                message:
                    "CLIENT_URL or SERVER_URL is missing from backend environment."
            });
        }

        // CHECK EXISTING PENDING PAYMENT

        const existingPendingPayment =
            await CommissionPayment.findOne({
                invoice: invoice._id,
                status: "pending"
            }).select("_id paymentMethod gatewayOrderId");

        if (existingPendingPayment) {
            return res.status(409).json({
                success: false,
                message:
                    "A payment is already pending for this invoice. Please wait for its result before trying again."
            });
        }

        // RECONCILE COMMISSION BALANCES

        const invoiceCommissions =
            await validateInvoiceCommissionBalances({
                invoice,
                providerId
            });

        let selectedCommissions = [];
        let amountCents = 0;

        // INDIVIDUAL SERVICE PAYMENT

        if (paymentScope === "service") {
            const commission =
                invoiceCommissions.find(
                    (item) =>
                        String(item._id) === String(commissionId)
                );

            if (
                !commission ||
                !["invoiced", "partially_paid"].includes(
                    commission.status
                )
            ) {
                return res.status(404).json({
                    success: false,
                    message:
                        "This service commission is not available for payment."
                });
            }

            amountCents =
                getCommissionOutstandingCents(commission);

            if (amountCents <= 0) {
                return res.status(400).json({
                    success: false,
                    message:
                        "This service commission has already been paid."
                });
            }

            selectedCommissions = [commission._id];
        }

        // WEEKLY BULK PAYMENT

        else if (paymentScope === "weekly") {
            const outstandingCommissions =
                invoiceCommissions.filter(
                    (commission) =>
                        ["invoiced", "partially_paid"].includes(
                            commission.status
                        ) &&
                        getCommissionOutstandingCents(commission) > 0
                );

            if (!outstandingCommissions.length) {
                return res.status(400).json({
                    success: false,
                    message:
                        "No unpaid service commissions are available."
                });
            }

            amountCents =
                outstandingCommissions.reduce(
                    (total, commission) =>
                        total +
                        getCommissionOutstandingCents(commission),
                    0
                );

            selectedCommissions =
                outstandingCommissions.map(
                    (commission) => commission._id
                );
        }

        // FULL INVOICE PAYMENT

        else {
            amountCents = invoiceOutstandingCents;
        }

        // FINAL AMOUNT VALIDATION

        if (amountCents <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid commission payment amount."
            });
        }

        if (amountCents > invoiceOutstandingCents) {
            return res.status(400).json({
                success: false,
                message:
                    "The selected commission amount exceeds the invoice outstanding amount."
            });
        }

        const amount = fromCents(amountCents);
        const formattedAmount = amount.toFixed(2);
        const currency = "LKR";

        // GENERATE UNIQUE ORDER ID

        const orderId =
            `NGC-${Date.now()}-${crypto
                .randomBytes(6)
                .toString("hex")
                .toUpperCase()}`;

        // GENERATE PAYHERE HASH

        const merchantSecretHash =
            md5(config.merchantSecret);

        const checkoutHash = md5(
            config.merchantId +
            orderId +
            formattedAmount +
            currency +
            merchantSecretHash
        );

        // CREATE PAYMENT RECORD

        const payment = await CommissionPayment.create({
            invoice: invoice._id,
            provider: provider._id,

            bookingCommissions: selectedCommissions,

            paymentScope,
            amount,

            paymentMethod: "payhere",

            paymentReference: orderId,
            paymentProof: null,

            gatewayOrderId: orderId,

            // PayHere pending status code is 0.
            // Keep the database field numeric.
            gatewayStatus: 0,

            gatewayCurrency: currency,
            status: "pending"
        });

        // ====================================
        // PAYHERE RETURN AND CANCEL URLS
        // ====================================

        const paymentReturnUrl =
            `${clientUrl}/provider/commission-payments?payhere=return&payment_id=${payment._id}`;

        const paymentCancelUrl =
            `${clientUrl}/provider/commission-payments?payhere=cancel&payment_id=${payment._id}`;

        const itemDescription =
            paymentScope === "service"
                ? `Service Commission - ${invoice.invoiceNumber}`
                : paymentScope === "weekly"
                    ? `Weekly Commission - ${invoice.invoiceNumber}`
                    : `Commission Invoice ${invoice.invoiceNumber}`;

        // RESPONSE

        return res.status(200).json({
            success: true,
            message: "PayHere checkout created successfully.",

            paymentId: payment._id,
            amount,
            paymentScope,

            actionUrl: config.actionUrl,

            formData: {
                merchant_id: config.merchantId,

                return_url: paymentReturnUrl,
                cancel_url: paymentCancelUrl,

                notify_url:
                    `${serverUrl}/api/payhere/notify`,

                first_name: firstName,
                last_name: lastName,

                email,
                phone,

                address,
                city,
                country: "Sri Lanka",

                order_id: orderId,
                items: itemDescription,

                currency,
                amount: formattedAmount,
                hash: checkoutHash
            }
        });

    } catch (error) {
        console.error(
            "Create PayHere checkout error:",
            error
        );

        if (error.message === "PAYHERE_CONFIG_MISSING") {
            return res.status(500).json({
                success: false,
                message:
                    "PayHere configuration is missing in backend environment."
            });
        }

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message:
                    "A payment is already pending for this invoice. Please wait for its result."
            });
        }

        if (
            [
                "COMMISSION_BALANCE_MISMATCH",
                "COMMISSION_NOT_PAYABLE",
                "INVALID_MONEY_VALUE"
            ].includes(error.message)
        ) {
            return res.status(409).json({
                success: false,
                message:
                    "Commission balances are inconsistent. Please contact the administrator."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to create PayHere checkout."
        });
    }
};

// ========================================
// VERIFY PAYHERE NOTIFICATION SIGNATURE
// ========================================

const verifyPayHereSignature = (
    body,
    merchantSecret
) => {
    const {
        merchant_id,
        order_id,
        payhere_amount,
        payhere_currency,
        status_code,
        md5sig
    } = body;

    if (
        !merchant_id ||
        !order_id ||
        !payhere_amount ||
        !payhere_currency ||
        status_code === undefined ||
        !md5sig
    ) {
        return false;
    }

    const localSignature = md5(
        merchant_id +
        order_id +
        payhere_amount +
        payhere_currency +
        status_code +
        md5(merchantSecret)
    );

    const received = String(md5sig).toUpperCase();

    if (!/^[A-F0-9]{32}$/.test(received)) {
        return false;
    }

    return crypto.timingSafeEqual(
        Buffer.from(localSignature, "hex"),
        Buffer.from(received, "hex")
    );
};

// ========================================
// PAYHERE NOTIFICATION CALLBACK
// ========================================

const notifyPayHere = async (req, res) => {
    let session;

    try {
        const config = getPayHereConfig();
        const body = req.body || {};

        // VERIFY MERCHANT

        if (
            String(body.merchant_id) !==
            String(config.merchantId)
        ) {
            return res.status(400).send("Invalid merchant.");
        }

        // VERIFY SIGNATURE

        if (
            !verifyPayHereSignature(
                body,
                config.merchantSecret
            )
        ) {
            console.error(
                "Invalid PayHere notification signature."
            );

            return res.status(400).send("Invalid signature.");
        }

        const orderId = String(body.order_id);
        const gatewayPaymentId = String(body.payment_id || "");
        const statusCode = String(body.status_code);

        const callbackCurrency =
            String(body.payhere_currency).toUpperCase();

        if (
            !/^\d+(\.\d{1,2})?$/.test(
                String(body.payhere_amount)
            )
        ) {
            return res.status(400).send("Invalid payment amount.");
        }

        const callbackAmountCents =
            toCents(body.payhere_amount);

        // FIND PAYMENT

        const payment =
            await CommissionPayment.findOne({
                gatewayOrderId: orderId,
                paymentMethod: "payhere"
            });

        if (!payment) {
            console.error(
                "PayHere payment order not found:",
                orderId
            );

            return res.status(404).send("Payment not found.");
        }

        // VERIFY AMOUNT AND CURRENCY

        if (
            callbackAmountCents !== toCents(payment.amount) ||
            callbackCurrency !==
                String(payment.gatewayCurrency).toUpperCase()
        ) {
            console.error(
                "PayHere amount or currency mismatch:",
                orderId
            );

            return res.status(400).send(
                "Payment details mismatch."
            );
        }

        // ====================================
        // CHARGEBACK
        // Process this before the already-approved
        // check so approved payments can be flagged.
        // ====================================

        if (statusCode === "-3") {
            await CommissionPayment.updateOne(
                {
                    _id: payment._id,
                    paymentMethod: "payhere",
                    gatewayOrderId: orderId
                },
                {
                    $set: {
                        gatewayStatus: -3,

                        adminNote:
                            "PayHere chargeback notification received. Admin review and reconciliation required."
                    }
                }
            );

            console.error(
                "PayHere chargeback notification:",
                orderId
            );

            return res.status(200).send(
                "Chargeback notification recorded."
            );
        }

        // ALREADY APPROVED

        if (payment.status === "approved") {
            if (
                payment.gatewayPaymentId &&
                payment.gatewayPaymentId !== gatewayPaymentId
            ) {
                return res.status(409).send(
                    "Payment ID mismatch."
                );
            }

            return res.status(200).send(
                "Already processed."
            );
        }

        // ALREADY REJECTED

        if (payment.status === "rejected") {
            return res.status(200).send(
                "Payment already closed."
            );
        }

        // PENDING

        if (statusCode === "0") {
            await CommissionPayment.updateOne(
                {
                    _id: payment._id,
                    status: "pending"
                },
                {
                    $set: {
                        gatewayStatus: 0
                    }
                }
            );

            return res.status(200).send(
                "Payment pending."
            );
        }

        // CANCELLED / FAILED

        if (
            statusCode === "-1" ||
            statusCode === "-2"
        ) {
            await CommissionPayment.updateOne(
                {
                    _id: payment._id,
                    status: "pending"
                },
                {
                    $set: {
                        status: "rejected",
                        gatewayStatus: Number(statusCode),

                        gatewayPaymentId:
                            gatewayPaymentId || null,

                        reviewedAt: new Date(),

                        adminNote:
                            statusCode === "-1"
                                ? "PayHere payment was cancelled."
                                : "PayHere payment failed."
                    }
                }
            );

            return res.status(200).send(
                "Payment failure recorded."
            );
        }

        // SUCCESS STATUS

        if (statusCode !== "2") {
            return res.status(400).send(
                "Unsupported payment status."
            );
        }

        if (!gatewayPaymentId) {
            return res.status(400).send(
                "Missing PayHere payment ID."
            );
        }

        // CHECK DUPLICATE GATEWAY PAYMENT ID

        const duplicateGatewayPayment =
            await CommissionPayment.findOne({
                gatewayPaymentId,
                _id: { $ne: payment._id }
            }).select("_id");

        if (duplicateGatewayPayment) {
            return res.status(409).send(
                "Duplicate payment ID."
            );
        }

        // ====================================
        // PROCESS SUCCESSFUL PAYMENT
        // ====================================

        session = await mongoose.startSession();

        let providerId = null;
        let approvedAmount = 0;
        let wasAlreadyProcessed = false;

        await session.withTransaction(async () => {
            const currentPayment =
                await CommissionPayment.findOne({
                    _id: payment._id,
                    status: "pending",
                    paymentMethod: "payhere",
                    gatewayOrderId: orderId
                }).session(session);

            if (!currentPayment) {
                const alreadyApproved =
                    await CommissionPayment.findOne({
                        _id: payment._id,
                        status: "approved",
                        gatewayPaymentId
                    }).session(session);

                if (alreadyApproved) {
                    wasAlreadyProcessed = true;
                    return;
                }

                throw new Error("PAYMENT_NOT_PENDING");
            }

            // GET INVOICE

            const invoice =
                await CommissionInvoice.findOne({
                    _id: currentPayment.invoice,
                    provider: currentPayment.provider
                }).session(session);

            if (!invoice) {
                throw new Error("INVOICE_NOT_FOUND");
            }

            const outstandingCents =
                toCents(invoice.outstandingAmount);

            const paymentAmountCents =
                toCents(currentPayment.amount);

            if (
                outstandingCents <= 0 ||
                paymentAmountCents <= 0 ||
                paymentAmountCents > outstandingCents
            ) {
                throw new Error("INVALID_PAYMENT_AMOUNT");
            }

            const now = new Date();

            // ALLOCATE COMMISSION PAYMENT

            await allocateCommissionPayment({
                invoice,
                payment: currentPayment,
                session
            });

            // UPDATE INVOICE BALANCE

            const newPaidCents =
                toCents(invoice.paidAmount) +
                paymentAmountCents;

            const newOutstandingCents =
                outstandingCents -
                paymentAmountCents;

            invoice.paidAmount =
                fromCents(newPaidCents);

            invoice.outstandingAmount =
                fromCents(newOutstandingCents);

            const invoiceFullyPaid =
                newOutstandingCents === 0;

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

            // APPROVE PAYHERE PAYMENT

            currentPayment.status = "approved";
            currentPayment.gatewayStatus = 2;

            currentPayment.gatewayPaymentId =
                gatewayPaymentId;

            currentPayment.gatewayCurrency =
                callbackCurrency;

            currentPayment.gatewayPaidAt = now;
            currentPayment.reviewedAt = now;
            currentPayment.reviewedBy = null;

            currentPayment.adminNote =
                "Automatically approved by PayHere.";

            await currentPayment.save({ session });

            // CLEAR BANK TRANSFER SUBMISSION DETAILS

            invoice.paymentSubmittedAt = null;
            invoice.paymentReference = null;
            invoice.paymentProof = null;

            invoice.verifiedBy = null;
            invoice.verifiedAt = now;

            await invoice.save({ session });

            // CLEAR PROVIDER SUSPENSION IF ALL INVOICES SETTLED

            await clearCommissionSuspensionIfSettled({
                providerId: currentPayment.provider,
                session
            });

            providerId = currentPayment.provider;
            approvedAmount = currentPayment.amount;
        });

        // ====================================
        // PROVIDER NOTIFICATION
        // ====================================

        if (providerId && !wasAlreadyProcessed) {
            try {
                await notifyProvider({
                    providerId,

                    title: "Commission Payment Successful",

                    message:
                        `Your PayHere commission payment of LKR ${Number(
                            approvedAmount
                        ).toFixed(2)} has been confirmed.`,

                    type: "commission_payment_approved"
                });
            } catch (notificationError) {
                console.error(
                    "PayHere provider notification error:",
                    notificationError
                );
            }
        }

        console.log(
            "PayHere commission payment approved:",
            orderId
        );

        return res.status(200).send(
            wasAlreadyProcessed
                ? "Already processed."
                : "Payment successfully processed."
        );

    } catch (error) {
        console.error(
            "PayHere notification error:",
            error
        );

        const clientErrors = [
            "PAYMENT_NOT_PENDING",
            "INVOICE_NOT_FOUND",
            "INVALID_PAYMENT_AMOUNT",
            "COMMISSION_RECORDS_MISSING",
            "COMMISSION_AMOUNT_MISMATCH",
            "COMMISSION_BALANCE_MISMATCH",
            "COMMISSION_ALLOCATION_FAILED",
            "COMMISSION_NOT_PAYABLE",
            "INVALID_PAYMENT_SCOPE",
            "INVALID_MONEY_VALUE"
        ];

        if (clientErrors.includes(error.message)) {
            return res.status(400).send(
                "Payment could not be processed. Please contact support."
            );
        }

        return res.status(500).send(
            "Notification processing failed."
        );

    } finally {
        if (session) {
            await session.endSession();
        }
    }
};

// ========================================
// GET PROVIDER PAYHERE PAYMENT STATUS
// ========================================

const getPayHerePaymentStatus = async (req, res) => {
    try {
        const providerId = getProviderId(req);
        const { paymentId } = req.params;

        if (
            !mongoose.isValidObjectId(providerId) ||
            !mongoose.isValidObjectId(paymentId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment details."
            });
        }

        const payment =
            await CommissionPayment.findOne({
                _id: paymentId,
                provider: providerId,
                paymentMethod: "payhere"
            })
                .select(
                    "invoice bookingCommissions paymentScope amount status gatewayOrderId gatewayPaymentId gatewayStatus gatewayCurrency gatewayPaidAt submittedAt reviewedAt adminNote"
                )
                .populate(
                    "invoice",
                    "invoiceNumber status totalCommission paidAmount outstandingAmount dueDate paidAt"
                )
                .populate(
                    "bookingCommissions",
                    "commissionAmount paidAmount outstandingAmount status confirmedAt paidAt"
                );

        if (!payment) {
            return res.status(404).json({
                success: false,
                message: "PayHere payment not found."
            });
        }

        return res.status(200).json({
            success: true,
            payment
        });

    } catch (error) {
        console.error(
            "Get PayHere payment status error:",
            error
        );

        return res.status(500).json({
            success: false,
            message:
                "Unable to retrieve PayHere payment status."
        });
    }
};

// ========================================
// EXPORTS
// ========================================

module.exports = {
    createCommissionCheckout,
    notifyPayHere,
    getPayHerePaymentStatus
};
