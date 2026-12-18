
const WalletTopUp = require("../models/WalletTopUp");
const WalletTransaction = require("../models/WalletTransaction");
const Provider = require("../models/Provider");

// Submit a wallet top-up request
const createTopUpRequest = async (req, res) => {
    try {
        const { amount, paymentReference, paymentMethod } = req.body;

        if (
            amount === undefined ||
            !Number.isFinite(Number(amount)) ||
            Number(amount) < 100 ||
            Number(amount) > 10000000
        ) {
            return res.status(400).json({
                success: false,
                message: "Top-up amount must be between Rs. 100 and Rs. 10,000,000."
            });
        }

        if (
            typeof paymentReference !== "string" ||
            !paymentReference.trim() ||
            paymentReference.trim().length > 100
        ) {
            return res.status(400).json({
                success: false,
                message: "A valid payment reference is required."
            });
        }

        const method = paymentMethod || "bank_transfer";

        if (!["bank_transfer", "payhere"].includes(method)) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment method."
            });
        }

        const provider = await Provider.findById(req.user.id);

        if (!provider || provider.role !== "provider") {
            return res.status(404).json({
                success: false,
                message: "Provider account not found."
            });
        }

        if (provider.isBlocked || provider.adminAccessStatus === "suspended") {
            return res.status(403).json({
                success: false,
                message: "Your account cannot submit wallet requests."
            });
        }

        const topUp = await WalletTopUp.create({
            provider: provider._id,
            amount: Number(amount),
            paymentMethod: method,
            paymentReference: paymentReference.trim()
        });

        return res.status(201).json({
            success: true,
            message: "Wallet top-up request submitted. Waiting for admin approval.",
            topUp
        });

    } catch (error) {
        console.error("Create top-up request error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to submit wallet top-up request."
        });
    }
};


// Provider views their wallet balance and transaction history
const getMyWallet = async (req, res) => {
    try {
        const provider = await Provider.findById(req.user.id)
            .select("walletBalance totalCommissionPaid totalWalletTopUps isActive");

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider account not found."
            });
        }

        const transactions = await WalletTransaction.find({
            provider: provider._id
        })
            .sort({ createdAt: -1 })
            .limit(50)
            .populate("booking", "bookingNumber")
            .select("-__v");

        const topUps = await WalletTopUp.find({
            provider: provider._id
        })
            .sort({ createdAt: -1 })
            .limit(20)
            .select("-__v");

        return res.status(200).json({
            success: true,
            wallet: {
                balance: provider.walletBalance,
                totalCommissionPaid: provider.totalCommissionPaid,
                totalWalletTopUps: provider.totalWalletTopUps,
                isActive: provider.isActive
            },
            transactions,
            topUpRequests: topUps
        });

    } catch (error) {
        console.error("Get wallet error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve wallet information."
        });
    }
};


module.exports = {
    createTopUpRequest,
    getMyWallet
};
