const SystemSetting = require("../models/SystemSetting");

// Get wallet settings
const getWalletSettings = async (req, res) => {
    try {
        const settings = await SystemSetting.findOne({
            settingKey: "global"
        });

        if (!settings) {
            return res.status(404).json({
                success: false,
                message: "Wallet settings not initialized."
            });
        }

        return res.status(200).json({
            success: true,
            settings: {
                commissionRate: settings.commissionRate,
                minimumWalletBalance: settings.minimumWalletBalance,
                updatedAt: settings.updatedAt
            }
        });

    } catch (error) {
        console.error("Get wallet settings error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve wallet settings."
        });
    }
};


// Update wallet settings
const updateWalletSettings = async (req, res) => {
    try {
        const { commissionRate, minimumWalletBalance } = req.body;

        const updates = {};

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

        if (minimumWalletBalance !== undefined) {
            const minimum = Number(minimumWalletBalance);

            if (!Number.isFinite(minimum) || minimum < 0 || minimum > 10000000) {
                return res.status(400).json({
                    success: false,
                    message: "Minimum wallet balance must be between 0 and 10,000,000."
                });
            }

            updates.minimumWalletBalance = minimum;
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
            message: "Wallet settings updated successfully.",
            settings: {
                commissionRate: settings.commissionRate,
                minimumWalletBalance: settings.minimumWalletBalance,
                updatedAt: settings.updatedAt
            }
        });

    } catch (error) {
        console.error("Update wallet settings error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to update wallet settings."
        });
    }
};


module.exports = {
    getWalletSettings,
    updateWalletSettings
};