
const CommissionInvoice = require("../models/CommissionInvoice");
const SystemSetting = require("../models/SystemSetting");
const Provider = require("../models/Provider");

const { notifyProvider } = require("./notificationService");

const checkOverdueCommissionInvoices = async () => {
    const now = new Date();

    try {
        const settings = await SystemSetting.findOne({
            settingKey: "global"
        }).lean();

        if (!settings) {
            throw new Error("GLOBAL_SETTINGS_NOT_FOUND");
        }

        // Automatic suspension disabled by admin
        if (settings.autoSuspendForOverdueCommission === false) {
            console.log(
                "Automatic commission suspension is disabled by admin."
            );

            return {
                success: true,
                overdueInvoiceCount: 0,
                suspendedProviderCount: 0,
                autoSuspensionEnabled: false
            };
        }

        const overdueInvoices = await CommissionInvoice.find({
            dueDate: { $lt: now },
            outstandingAmount: { $gt: 0 },
            status: {
                $in: ["unpaid", "partially_paid", "rejected", "overdue"]
            }
        }).select("_id provider invoiceNumber outstandingAmount dueDate");

        let suspendedCount = 0;
        let processedCount = 0;

        for (const invoice of overdueInvoices) {
            try {
                const updatedInvoice = await CommissionInvoice.updateOne(
                    {
                        _id: invoice._id,
                        outstandingAmount: { $gt: 0 },
                        status: {
                            $in: ["unpaid", "partially_paid", "rejected", "overdue"]
                        }
                    },
                    {
                        $set: {
                            status: "overdue"
                        }
                    }
                );

                if (updatedInvoice.matchedCount !== 1) {
                    continue;
                }

                processedCount++;

                const provider = await Provider.findOneAndUpdate(
                    {
                        _id: invoice.provider,
                        commissionSuspended: { $ne: true }
                    },
                    {
                        $set: {
                            commissionSuspended: true,
                            commissionSuspendedAt: now,
                            commissionSuspensionReason:
                                `Overdue commission invoice ${invoice.invoiceNumber}`
                        }
                    },
                    { new: true }
                ).select("_id name");

                if (provider) {
                    suspendedCount++;

                    try {
                        await notifyProvider({
                            providerId: provider._id,
                            title: "Provider Account Temporarily Suspended",
                            message:
                                `Your account has been temporarily suspended because ` +
                                `commission invoice ${invoice.invoiceNumber} remains unpaid. ` +
                                `Outstanding amount: LKR ${Number(
                                    invoice.outstandingAmount
                                ).toFixed(2)}. ` +
                                `Please settle the payment and submit proof for admin verification.`,
                            type: "commission_account_suspended"
                        });
                    } catch (notificationError) {
                        console.error(
                            "Commission suspension notification error:",
                            notificationError
                        );
                    }
                }
            } catch (invoiceError) {
                console.error(
                    `Overdue invoice processing failed (${invoice.invoiceNumber}):`,
                    invoiceError
                );
            }
        }

        console.log(
            `Overdue commission check completed. ` +
            `Processed invoices: ${processedCount}, ` +
            `Newly suspended providers: ${suspendedCount}`
        );

        return {
            success: true,
            overdueInvoiceCount: processedCount,
            suspendedProviderCount: suspendedCount,
            autoSuspensionEnabled: true
        };
    } catch (error) {
        console.error("Overdue commission check failed:", error);
        throw error;
    }
};

module.exports = {
    checkOverdueCommissionInvoices
};
