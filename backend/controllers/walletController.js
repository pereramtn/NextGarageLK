
const WalletTopUp = require("../models/WalletTopUp");
const WalletTransaction = require("../models/WalletTransaction");
const Provider = require("../models/Provider");
const Booking = require("../models/Booking");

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


// Provider earnings dashboard
const getProviderEarnings = async (req, res) => {
    try {
        const provider = await Provider.findById(req.user.id)
            .select("walletBalance totalCommissionPaid totalWalletTopUps");

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider account not found."
            });
        }

        // Calculate completed booking earnings
        const earnings = await Booking.aggregate([
            {
                $match: {
                    provider: provider._id,
                    status: "completed"
                }
            },
            {
                $group: {
                    _id: null,
                    totalCompletedBookings: { $sum: 1 },
                    totalServiceRevenue: {
                        $sum: { $ifNull: ["$finalPrice", 0] }
                    },
                    averageServicePrice: {
                        $avg: "$finalPrice"
                    }
                }
            }
        ]);

        const summary = earnings[0] || {
            totalCompletedBookings: 0,
            totalServiceRevenue: 0,
            averageServicePrice: 0
        };

        return res.status(200).json({
            success: true,
            earnings: {
                totalCompletedBookings:
                    summary.totalCompletedBookings,

                totalServiceRevenue:
                    Number(summary.totalServiceRevenue.toFixed(2)),

                averageServicePrice:
                    Number((summary.averageServicePrice || 0).toFixed(2)),

                totalCommissionPaid:
                    provider.totalCommissionPaid,

                walletBalance:
                    provider.walletBalance,

                totalWalletTopUps:
                    provider.totalWalletTopUps
            }
        });

    } catch (error) {
        console.error("Provider earnings error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve provider earnings."
        });
    }
};


// Provider monthly earnings report
const getProviderMonthlyEarnings = async (req, res) => {
    try {
        const provider = await Provider.findById(req.user.id);

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider account not found."
            });
        }

        const monthlyEarnings = await Booking.aggregate([
            {
                $match: {
                    provider: provider._id,
                    status: "completed",
                    completedAt: { $ne: null }
                }
            },
            {
                $group: {
                    _id: {
                        year: {
                            $year: {
                                date: "$completedAt",
                                timezone: "Asia/Colombo"
                            }
                        },
                        month: {
                            $month: {
                                date: "$completedAt",
                                timezone: "Asia/Colombo"
                            }
                        }
                    },
                    totalCompletedBookings: { $sum: 1 },
                    totalServiceRevenue: {
                        $sum: { $ifNull: ["$finalPrice", 0] }
                    },
                    averageServicePrice: {
                        $avg: "$finalPrice"
                    }
                }
            },
            {
                $sort: {
                    "_id.year": -1,
                    "_id.month": -1
                }
            }
        ]);

        const monthlyCommission = await WalletTransaction.aggregate([
            {
                $match: {
                    provider: provider._id,
                    type: "commission",
                    direction: "debit"
                }
            },
            {
                $group: {
                    _id: {
                        year: {
                            $year: {
                                date: "$createdAt",
                                timezone: "Asia/Colombo"
                            }
                        },
                        month: {
                            $month: {
                                date: "$createdAt",
                                timezone: "Asia/Colombo"
                            }
                        }
                    },
                    totalCommissionPaid: { $sum: "$amount" }
                }
            }
        ]);

        const commissionMap = new Map(
            monthlyCommission.map(item => [
                `${item._id.year}-${item._id.month}`,
                item.totalCommissionPaid
            ])
        );

        const report = monthlyEarnings.map(item => {
            const key = `${item._id.year}-${item._id.month}`;

            return {
                year: item._id.year,
                month: item._id.month,
                totalCompletedBookings:
                    item.totalCompletedBookings,
                totalServiceRevenue:
                    Number(item.totalServiceRevenue.toFixed(2)),
                averageServicePrice:
                    Number((item.averageServicePrice || 0).toFixed(2)),
                totalCommissionPaid:
                    Number((commissionMap.get(key) || 0).toFixed(2))
            };
        });

        return res.status(200).json({
            success: true,
            count: report.length,
            monthlyEarnings: report
        });

    } catch (error) {
        console.error("Monthly earnings error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve monthly earnings."
        });
    }
};



module.exports = {
    createTopUpRequest,
    getMyWallet,
    getProviderEarnings,
    getProviderMonthlyEarnings
};