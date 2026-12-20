
const mongoose = require("mongoose");

const Provider = require("../models/Provider");
const BookingCommission = require("../models/BookingCommission");
const CommissionInvoice = require("../models/CommissionInvoice");
const SystemSetting = require("../models/SystemSetting");

const { notifyProvider } = require("../services/notificationService");


// ROUND MONEY
const roundMoney = (value) =>
    Math.round((Number(value) + Number.EPSILON) * 100) / 100;


// GENERATE INVOICE NUMBER
const generateInvoiceNumber = () => {
    const date = new Date();

    const datePart = [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0")
    ].join("");

    const randomPart = Math.random()
        .toString(36)
        .substring(2, 8)
        .toUpperCase();

    return `NG-COM-${datePart}-${randomPart}`;
};


// SAFE PROVIDER NOTIFICATION
const safeNotifyProvider = async (payload) => {
    try {
        await notifyProvider(payload);
    } catch (error) {
        console.error("Commission notification error:", error);
    }
};


// GENERATE WEEKLY COMMISSION INVOICES
const generateWeeklyCommissionInvoices = async () => {
    const session = await mongoose.startSession();

    const generatedInvoices = [];

    try {
        const settings = await SystemSetting.findOne({
            settingKey: "global"
        }).lean();

        if (!settings) {
            throw new Error("GLOBAL_SETTINGS_NOT_FOUND");
        }

        const deadlineDays = Number(
            settings.commissionPaymentDeadlineDays || 3
        );

        const now = new Date();

        // Previous completed week: Monday to Sunday (Sri Lanka time).
        const sriLankaDate = new Date(
            now.toLocaleString("en-US", {
                timeZone: "Asia/Colombo"
            })
        );

        const day = sriLankaDate.getDay();

        const daysSinceMonday = (day + 6) % 7;

        const periodEndLocal = new Date(sriLankaDate);
        periodEndLocal.setHours(0, 0, 0, 0);
        periodEndLocal.setDate(
            periodEndLocal.getDate() - daysSinceMonday
        );

        const periodStartLocal = new Date(periodEndLocal);
        periodStartLocal.setDate(
            periodStartLocal.getDate() - 7
        );

        // Convert Sri Lanka local dates into UTC timestamps.
        const periodStart = new Date(
            periodStartLocal.getTime() -
            (5 * 60 + 30) * 60 * 1000
        );

        const periodEnd = new Date(
            periodEndLocal.getTime() -
            (5 * 60 + 30) * 60 * 1000
        );

        const dueDate = new Date(
            now.getTime() + deadlineDays * 24 * 60 * 60 * 1000
        );

        // Find providers with unbilled commissions from this week.
        const providerIds = await BookingCommission.distinct(
            "provider",
            {
                status: "unbilled",
                confirmedAt: {
                    $gte: periodStart,
                    $lt: periodEnd
                }
            }
        );

        for (const providerId of providerIds) {
            try {
                let invoice = null;

                await session.withTransaction(async () => {

                    const commissions = await BookingCommission.find({
                        provider: providerId,
                        status: "unbilled",
                        confirmedAt: {
                            $gte: periodStart,
                            $lt: periodEnd
                        }
                    }).session(session);

                    if (!commissions.length) {
                        return;
                    }

                    const commissionIds = commissions.map(
                        item => item._id
                    );

                    const totalServiceValue = roundMoney(
                        commissions.reduce(
                            (sum, item) => sum + item.servicePrice,
                            0
                        )
                    );

                    const totalCommission = roundMoney(
                        commissions.reduce(
                            (sum, item) => sum + item.commissionAmount,
                            0
                        )
                    );

                    const commissionRate =
                        commissions[0].commissionRate;

                    const createdInvoice =
                        await CommissionInvoice.create(
                            [{
                                invoiceNumber: generateInvoiceNumber(),
                                provider: providerId,
                                periodStart,
                                periodEnd,
                                totalServiceValue,
                                commissionRate,
                                totalCommission,
                                paidAmount: 0,
                                outstandingAmount: totalCommission,
                                bookings: commissions.map(
                                    item => item.booking
                                ),
                                status: "unpaid",
                                issuedAt: now,
                                dueDate
                            }],
                            { session }
                        );

                    const updated = await BookingCommission.updateMany(
                        {
                            _id: { $in: commissionIds },
                            status: "unbilled"
                        },
                        {
                            $set: {
                                status: "invoiced",
                                invoice: createdInvoice[0]._id,
                                invoicedAt: now
                            }
                        },
                        { session }
                    );

                    if (updated.modifiedCount !== commissions.length) {
                        throw new Error("COMMISSION_ASSIGNMENT_FAILED");
                    }

                    invoice = createdInvoice[0];
                });

                if (invoice) {
                    generatedInvoices.push(invoice);

                    await safeNotifyProvider({
                        providerId,
                        title: "Weekly Commission Invoice",
                        message:
                            `Your weekly commission invoice ${invoice.invoiceNumber} ` +
                            `has been generated. Amount due: LKR ${invoice.totalCommission.toFixed(2)}. ` +
                            `Please pay within ${deadlineDays} days.`,
                        type: "commission_invoice"
                    });
                }

            } catch (providerError) {
                console.error(
                    `Invoice generation failed for provider ${providerId}:`,
                    providerError
                );
            }
        }

        return {
            success: true,
            count: generatedInvoices.length,
            invoices: generatedInvoices
        };

    } finally {
        await session.endSession();
    }
};


module.exports = {
    generateWeeklyCommissionInvoices
};
