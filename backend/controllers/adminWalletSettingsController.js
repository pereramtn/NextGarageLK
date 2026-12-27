
const SystemSetting = require("../models/SystemSetting");

// Get wallet, provider report, commission and travel fee settings
const getWalletSettings = async (req, res) => {
    try {
        const settings = await SystemSetting.findOne({
            settingKey: "global"
        });

        if (!settings) {
            return res.status(404).json({
                success: false,
                message: "System settings not initialized."
            });
        }

        return res.status(200).json({
            success: true,
            settings: {
                commissionRate: settings.commissionRate,
                commissionBillingCycle: settings.commissionBillingCycle,
                commissionPaymentDeadlineDays:
                    settings.commissionPaymentDeadlineDays,
                autoSuspendForOverdueCommission:
                    settings.autoSuspendForOverdueCommission,
                minimumWalletBalance: settings.minimumWalletBalance,
                providerReportThreshold: settings.providerReportThreshold,

                // Travel fee settings
                travelFeePerKm: settings.travelFeePerKm,
                minimumTravelFee: settings.minimumTravelFee,

                updatedAt: settings.updatedAt
            }
        });
    } catch (error) {
        console.error("Get settings error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve system settings."
        });
    }
};


// Update wallet, provider report, commission and travel fee settings
const updateWalletSettings = async (req, res) => {
    try {
        const {
            commissionRate,
            commissionBillingCycle,
            commissionPaymentDeadlineDays,
            autoSuspendForOverdueCommission,
            minimumWalletBalance,
            providerReportThreshold,
            travelFeePerKm,
            minimumTravelFee
        } = req.body;

        const updates = {};

        // Commission rate
        if (commissionRate !== undefined) {
            const rate = Number(commissionRate);

            if (!Number.isFinite(rate) || rate < 0 || rate > 100) {
                return res.status(400).json({
                    success: false,
                    message: "Commission rate must be between 0 and 100."
                });
            }

            updates.commissionRate = rate;
        }

        // Commission billing cycle
        if (commissionBillingCycle !== undefined) {
            if (commissionBillingCycle !== "weekly") {
                return res.status(400).json({
                    success: false,
                    message: "Only weekly commission billing is currently supported."
                });
            }

            updates.commissionBillingCycle = commissionBillingCycle;
        }

        // Payment deadline
        if (commissionPaymentDeadlineDays !== undefined) {
            const deadline = Number(commissionPaymentDeadlineDays);

            if (
                !Number.isInteger(deadline) ||
                deadline < 1 ||
                deadline > 30
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Payment deadline must be between 1 and 30 days."
                });
            }

            updates.commissionPaymentDeadlineDays = deadline;
        }

        // Automatic suspension
        if (autoSuspendForOverdueCommission !== undefined) {
            if (typeof autoSuspendForOverdueCommission !== "boolean") {
                return res.status(400).json({
                    success: false,
                    message: "Automatic suspension must be true or false."
                });
            }

            updates.autoSuspendForOverdueCommission =
                autoSuspendForOverdueCommission;
        }

        // Minimum wallet balance
        if (minimumWalletBalance !== undefined) {
            const minimum = Number(minimumWalletBalance);

            if (
                !Number.isFinite(minimum) ||
                minimum < 0 ||
                minimum > 10000000
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Minimum wallet balance must be between 0 and 10,000,000."
                });
            }

            updates.minimumWalletBalance = minimum;
        }

        // Provider report threshold
        if (providerReportThreshold !== undefined) {
            const threshold = Number(providerReportThreshold);

            if (
                !Number.isInteger(threshold) ||
                threshold < 1 ||
                threshold > 100
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Provider report threshold must be between 1 and 100."
                });
            }

            updates.providerReportThreshold = threshold;
        }

        // Travel fee per kilometre
        if (travelFeePerKm !== undefined) {
            const rate = Number(travelFeePerKm);

            if (
                !Number.isFinite(rate) ||
                rate < 0 ||
                rate > 1000000
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Travel fee per km must be between 0 and 1,000,000."
                });
            }

            updates.travelFeePerKm = rate;
        }

        // Minimum travel fee
        if (minimumTravelFee !== undefined) {
            const minimum = Number(minimumTravelFee);

            if (
                !Number.isFinite(minimum) ||
                minimum < 0 ||
                minimum > 10000000
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Minimum travel fee must be between 0 and 10,000,000."
                });
            }

            updates.minimumTravelFee = minimum;
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                success: false,
                message: "Provide at least one setting to update."
            });
        }

        updates.updatedBy = req.user.id;

        const settings = await SystemSetting.findOneAndUpdate(
            { settingKey: "global" },
            { $set: updates },
            {
                new: true,
                upsert: true,
                runValidators: true,
                setDefaultsOnInsert: true
            }
        );

        return res.status(200).json({
            success: true,
            message: "System settings updated successfully.",
            settings: {
                commissionRate: settings.commissionRate,
                commissionBillingCycle: settings.commissionBillingCycle,
                commissionPaymentDeadlineDays:
                    settings.commissionPaymentDeadlineDays,
                autoSuspendForOverdueCommission:
                    settings.autoSuspendForOverdueCommission,
                minimumWalletBalance: settings.minimumWalletBalance,
                providerReportThreshold: settings.providerReportThreshold,

                // Travel fee settings
                travelFeePerKm: settings.travelFeePerKm,
                minimumTravelFee: settings.minimumTravelFee,

                updatedAt: settings.updatedAt
            }
        });
    } catch (error) {
        console.error("Update settings error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to update system settings."
        });
    }
};

module.exports = {
    getWalletSettings,
    updateWalletSettings
};
