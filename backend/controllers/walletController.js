
const mongoose = require("mongoose");

const WalletTopUp = require("../models/WalletTopUp");
const WalletTransaction = require("../models/WalletTransaction");
const Provider = require("../models/Provider");
const Booking = require("../models/Booking");


// CONSTANTS
const TIME_ZONE = "Asia/Colombo";
const MIN_TOPUP_AMOUNT = 100;
const MAX_TOPUP_AMOUNT = 10000000;


// VALIDATE PROVIDER ACCOUNT
const isValidProviderRequest = (req) => {
    return (
        req.user &&
        req.user.role === "provider" &&
        mongoose.isValidObjectId(req.user.id)
    );
};


// ROUND MONEY TO TWO DECIMAL PLACES
const roundMoney = (amount) => {
    const value = Number(amount || 0);

    if (!Number.isFinite(value)) {
        return 0;
    }

    return Math.round(
        (value + Number.EPSILON) * 100
    ) / 100;
};


// SUBMIT A WALLET TOP-UP REQUEST
const createTopUpRequest = async (req, res) => {
    try {
        if (!isValidProviderRequest(req)) {
            return res.status(401).json({
                success: false,
                message: "Invalid provider authentication."
            });
        }

        const {
            amount,
            paymentReference,
            paymentMethod
        } = req.body;

        // Strict amount validation
        if (
            typeof amount !== "number" ||
            !Number.isFinite(amount) ||
            amount < MIN_TOPUP_AMOUNT ||
            amount > MAX_TOPUP_AMOUNT
        ) {
            return res.status(400).json({
                success: false,
                message: "Top-up amount must be between Rs. 100 and Rs. 10,000,000."
            });
        }

        // Payment reference validation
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

        // Payment method validation
        const method = paymentMethod === undefined
            ? "bank_transfer"
            : paymentMethod;

        if (
            typeof method !== "string" ||
            !["bank_transfer", "payhere"].includes(method)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment method."
            });
        }

        const normalizedReference = paymentReference.trim();

        // Find provider
        const provider = await Provider.findById(req.user.id)
            .select("_id isBlocked adminAccessStatus");

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider account not found."
            });
        }

        if (
            provider.isBlocked ||
            provider.adminAccessStatus === "suspended"
        ) {
            return res.status(403).json({
                success: false,
                message: "Your account cannot submit wallet requests."
            });
        }

        // Prevent reuse of an existing payment reference
        const existingRequest = await WalletTopUp.findOne({
            provider: provider._id,
            paymentReference: normalizedReference
        }).select("_id status");

        if (existingRequest) {
            return res.status(409).json({
                success: false,
                message: "This payment reference has already been submitted."
            });
        }

        const topUp = await WalletTopUp.create({
            provider: provider._id,
            amount,
            paymentMethod: method,
            paymentReference: normalizedReference
        });

        // Return only safe fields
        const responseTopUp = {
            _id: topUp._id,
            amount: topUp.amount,
            paymentMethod: topUp.paymentMethod,
            paymentReference: topUp.paymentReference,
            status: topUp.status,
            createdAt: topUp.createdAt
        };

        return res.status(201).json({
            success: true,
            message: "Wallet top-up request submitted. Waiting for admin approval.",
            topUp: responseTopUp
        });

    } catch (error) {
        console.error("Create top-up request error:", error);

        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: "Invalid top-up request information."
            });
        }

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "This payment reference has already been submitted."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to submit wallet top-up request."
        });
    }
};


// PROVIDER VIEWS THEIR WALLET BALANCE AND TRANSACTION HISTORY
const getMyWallet = async (req, res) => {
    try {
        if (!isValidProviderRequest(req)) {
            return res.status(401).json({
                success: false,
                message: "Invalid provider authentication."
            });
        }

        const provider = await Provider.findById(req.user.id)
            .select(
                "+walletBalance +totalCommissionPaid +totalWalletTopUps isActive"
            );

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider account not found."
            });
        }

        // Retrieve only this provider's wallet transactions
        const transactions = await WalletTransaction.find({
            provider: provider._id
        })
            .select(
                "type direction amount balanceBefore balanceAfter description createdAt booking"
            )
            .populate({
                path: "booking",
                select: "bookingNumber"
            })
            .sort({
                createdAt: -1,
                _id: -1
            })
            .limit(50)
            .lean();

        // Retrieve only this provider's top-up requests
        const topUps = await WalletTopUp.find({
            provider: provider._id
        })
            .select(
                "amount paymentMethod paymentReference receiptImage status adminNote reviewedAt createdAt"
            )
            .sort({
                createdAt: -1,
                _id: -1
            })
            .limit(20)
            .lean();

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


// PROVIDER EARNINGS DASHBOARD
const getProviderEarnings = async (req, res) => {
    try {
        if (!isValidProviderRequest(req)) {
            return res.status(401).json({
                success: false,
                message: "Invalid provider authentication."
            });
        }

        const provider = await Provider.findById(req.user.id)
            .select(
                "+walletBalance +totalCommissionPaid +totalWalletTopUps"
            );

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider account not found."
            });
        }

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

                    totalCompletedBookings: {
                        $sum: 1
                    },

                    totalServiceRevenue: {
                        $sum: {
                            $ifNull: ["$finalPrice", 0]
                        }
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
                    roundMoney(summary.totalServiceRevenue),

                averageServicePrice:
                    roundMoney(summary.averageServicePrice),

                totalCommissionPaid:
                    roundMoney(provider.totalCommissionPaid),

                walletBalance:
                    roundMoney(provider.walletBalance),

                totalWalletTopUps:
                    roundMoney(provider.totalWalletTopUps)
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


// PROVIDER MONTHLY EARNINGS REPORT
const getProviderMonthlyEarnings = async (req, res) => {
    try {
        if (!isValidProviderRequest(req)) {
            return res.status(401).json({
                success: false,
                message: "Invalid provider authentication."
            });
        }

        const provider = await Provider.findById(req.user.id)
            .select("_id");

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider account not found."
            });
        }

        // Group completed booking revenue by completion month
        const monthlyEarnings = await Booking.aggregate([
            {
                $match: {
                    provider: provider._id,
                    status: "completed",
                    completedAt: {
                        $ne: null
                    }
                }
            },
            {
                $group: {
                    _id: {
                        year: {
                            $year: {
                                date: "$completedAt",
                                timezone: TIME_ZONE
                            }
                        },
                        month: {
                            $month: {
                                date: "$completedAt",
                                timezone: TIME_ZONE
                            }
                        }
                    },

                    totalCompletedBookings: {
                        $sum: 1
                    },

                    totalServiceRevenue: {
                        $sum: {
                            $ifNull: ["$finalPrice", 0]
                        }
                    },

                    averageServicePrice: {
                        $avg: "$finalPrice"
                    }
                }
            }
        ]);

        // Group commission transactions by transaction creation month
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
                                timezone: TIME_ZONE
                            }
                        },
                        month: {
                            $month: {
                                date: "$createdAt",
                                timezone: TIME_ZONE
                            }
                        }
                    },

                    totalCommissionPaid: {
                        $sum: "$amount"
                    }
                }
            }
        ]);

        // Merge revenue and commission month records
        const reportMap = new Map();

        for (const item of monthlyEarnings) {
            const key = `${item._id.year}-${item._id.month}`;

            reportMap.set(key, {
                year: item._id.year,
                month: item._id.month,

                totalCompletedBookings:
                    item.totalCompletedBookings,

                totalServiceRevenue:
                    roundMoney(item.totalServiceRevenue),

                averageServicePrice:
                    roundMoney(item.averageServicePrice),

                totalCommissionPaid: 0
            });
        }

        for (const item of monthlyCommission) {
            const key = `${item._id.year}-${item._id.month}`;

            if (!reportMap.has(key)) {
                reportMap.set(key, {
                    year: item._id.year,
                    month: item._id.month,
                    totalCompletedBookings: 0,
                    totalServiceRevenue: 0,
                    averageServicePrice: 0,
                    totalCommissionPaid: 0
                });
            }

            reportMap.get(key).totalCommissionPaid =
                roundMoney(item.totalCommissionPaid);
        }

        const report = Array.from(reportMap.values())
            .sort((a, b) => {
                if (b.year !== a.year) {
                    return b.year - a.year;
                }

                return b.month - a.month;
            });

        return res.status(200).json({
            success: true,
            count: report.length,
            timezone: TIME_ZONE,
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
