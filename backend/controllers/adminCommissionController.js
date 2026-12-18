
const WalletTransaction = require("../models/WalletTransaction");
const Provider = require("../models/Provider");

// Get overall commission and wallet summary
const getCommissionSummary = async (req, res) => {
    try {
        const [
            commissionResult,
            topUpResult,
            providerWallets
        ] = await Promise.all([
            WalletTransaction.aggregate([
                {
                    $match: {
                        type: "commission",
                        direction: "debit"
                    }
                },
                {
                    $group: {
                        _id: null,
                        totalCommission: { $sum: "$amount" },
                        transactionCount: { $sum: 1 }
                    }
                }
            ]),

            WalletTransaction.aggregate([
                {
                    $match: {
                        type: "topup",
                        direction: "credit"
                    }
                },
                {
                    $group: {
                        _id: null,
                        totalTopUps: { $sum: "$amount" },
                        transactionCount: { $sum: 1 }
                    }
                }
            ]),

            Provider.aggregate([
                {
                    $group: {
                        _id: null,
                        totalWalletBalance: { $sum: "$walletBalance" },
                        outstandingProviderBalance: {
                            $sum: {
                                $cond: [
                                    { $lt: ["$walletBalance", 0] },
                                    { $abs: "$walletBalance" },
                                    0
                                ]
                            }
                        },
                        providerCount: { $sum: 1 }
                    }
                }
            ])
        ]);

        const commission = commissionResult[0] || {};
        const topUps = topUpResult[0] || {};
        const wallets = providerWallets[0] || {};

        return res.status(200).json({
            success: true,
            report: {
                totalCommissionEarned: commission.totalCommission || 0,
                commissionTransactions: commission.transactionCount || 0,

                totalWalletTopUps: topUps.totalTopUps || 0,
                topUpTransactions: topUps.transactionCount || 0,

                totalProviderWalletBalance: wallets.totalWalletBalance || 0,
                outstandingProviderBalance:
                    wallets.outstandingProviderBalance || 0,

                totalProviders: wallets.providerCount || 0
            }
        });

    } catch (error) {
        console.error("Commission summary error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to generate commission summary."
        });
    }
};


// Get monthly commission report
const getMonthlyCommissionReport = async (req, res) => {
    try {
        const currentYear = new Date().getFullYear();
        const year = req.query.year === undefined
            ? currentYear
            : Number(req.query.year);

        if (
            !Number.isInteger(year) ||
            year < 2000 ||
            year > 2100
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid year between 2000 and 2100."
            });
        }

        const startDate = new Date(Date.UTC(year, 0, 1));
        const endDate = new Date(Date.UTC(year + 1, 0, 1));

        const monthlyReport = await WalletTransaction.aggregate([
            {
                $match: {
                    type: "commission",
                    direction: "debit",
                    createdAt: {
                        $gte: startDate,
                        $lt: endDate
                    }
                }
            },
            {
                $group: {
                    _id: {
                        $month: {
                            date: "$createdAt",
                            timezone: "Asia/Colombo"
                        }
                    },
                    totalCommission: { $sum: "$amount" },
                    transactionCount: { $sum: 1 }
                }
            },
            {
                $sort: { _id: 1 }
            },
            {
                $project: {
                    _id: 0,
                    month: "$_id",
                    totalCommission: 1,
                    transactionCount: 1
                }
            }
        ]);

        const months = Array.from({ length: 12 }, (_, index) => {
            const existing = monthlyReport.find(
                item => item.month === index + 1
            );

            return {
                month: index + 1,
                totalCommission: existing
                    ? existing.totalCommission
                    : 0,
                transactionCount: existing
                    ? existing.transactionCount
                    : 0
            };
        });

        const yearlyTotal = months.reduce(
            (total, item) => total + item.totalCommission,
            0
        );

        return res.status(200).json({
            success: true,
            year,
            yearlyTotal,
            months
        });

    } catch (error) {
        console.error("Monthly commission report error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to generate monthly commission report."
        });
    }
};


// Get commission and wallet details for each provider
const getProviderCommissionReport = async (req, res) => {
    try {
        const providers = await Provider.aggregate([
            {
                $lookup: {
                    from: "wallettransactions",
                    let: { providerId: "$_id" },
                    pipeline: [
                        {
                            $match: {
                                $expr: {
                                    $and: [
                                        { $eq: ["$provider", "$$providerId"] },
                                        { $eq: ["$type", "commission"] },
                                        { $eq: ["$direction", "debit"] }
                                    ]
                                }
                            }
                        },
                        {
                            $group: {
                                _id: null,
                                totalCommission: { $sum: "$amount" },
                                commissionCount: { $sum: 1 }
                            }
                        }
                    ],
                    as: "commissionData"
                }
            },
            {
                $project: {
                    name: 1,
                    phone: 1,
                    businessName: 1,
                    walletBalance: 1,
                    totalWalletTopUps: 1,
                    isActive: 1,
                    totalCommissionPaid: {
                        $ifNull: [
                            { $arrayElemAt: ["$commissionData.totalCommission", 0] },
                            0
                        ]
                    },
                    commissionTransactions: {
                        $ifNull: [
                            { $arrayElemAt: ["$commissionData.commissionCount", 0] },
                            0
                        ]
                    }
                }
            },
            {
                $sort: { totalCommissionPaid: -1 }
            }
        ]);

        return res.status(200).json({
            success: true,
            count: providers.length,
            providers
        });

    } catch (error) {
        console.error("Provider commission report error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to generate provider commission report."
        });
    }
};


module.exports = {
    getCommissionSummary,
    getMonthlyCommissionReport,
    getProviderCommissionReport
};
