
const dotenv = require("dotenv");
dotenv.config();

const connectDB = require("../config/db");
const SystemSetting = require("../models/SystemSetting");

const initializeWalletSettings = async () => {
    try {
        await connectDB();

        const settings = await SystemSetting.findOneAndUpdate(
            { settingKey: "global" },
            {
                $setOnInsert: {
                    settingKey: "global",
                    commissionRate: 10,
                    minimumWalletBalance: 1000
                }
            },
            {
                new: true,
                upsert: true,
                runValidators: true
            }
        );

        console.log("Wallet settings initialized:");
        console.log({
            commissionRate: settings.commissionRate,
            minimumWalletBalance: settings.minimumWalletBalance
        });

        process.exit(0);
    } catch (error) {
        console.error("Wallet settings initialization failed:", error);
        process.exit(1);
    }
};

initializeWalletSettings();
