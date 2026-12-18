
const mongoose = require("mongoose");

const WalletTransaction = require("../models/WalletTransaction");
const Provider = require("../models/Provider");


// CONSTANTS
const TIME_ZONE = "Asia/Colombo";
const DEFAULT_PAGE_SIZE = 10;
const MAX_PAGE_SIZE = 100;


// VALIDATE ADMIN ID
const isValidAdminId = (adminId) => {
    return mongoose.isValidObjectId(adminId);
};


// GET CURRENT YEAR IN SRI LANKA TIMEZONE
const getCurrentSriLankaYear = () => {
    return Number(
        new Intl.DateTimeFormat("en-US", {
            timeZone: TIME_ZONE,
            year: "numeric"
        }).format(new Date())
    );
};


// GET OVERALL COMMISSION AND WALLET SUMMARY
const getCommissionSummary = async (req, res) => {
    try {
        if (!isValidAdminId(req.user.id)) {
            return res.status(401).json({
                success: false,
                message: "Invalid admin account."
            });
        }

        const [
            commissionResult,
            topUpResult,
            providerWallets
        ] = await Promise.all([

            // Total commission earned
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
                        totalCommission: {
                            $sum: "$amount"
                        },
                        transactionCount: {
                            $sum: 1
                        }
                    }
                }
            ]),

            // Total wallet top-ups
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
                        totalTopUps: {
                            $sum: "$amount"
                        },
                        transactionCount: {
                            $sum: 1
                        }
                    }
                }
            ]),

            // Provider wallet summary
            Provider.aggregate([
                {
                    $group: {
                        _id: null,

                        totalWalletBalance: {
                            $sum: "$walletBalance"
                        },

                        outstandingProviderBalance: {
                            $sum: {
                                $cond: [
                                    {
                                        $lt: [
                                            "$walletBalance",
                                            0
                                        ]
                                    },
                                    {
                                        $abs: "$walletBalance"
                                    },
                                    0
                                ]
                            }
                        },

                        providerCount: {
                            $sum: 1
                        }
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
                totalCommissionEarned:
                    commission.totalCommission || 0,

                commissionTransactions:
                    commission.transactionCount || 0,

                totalWalletTopUps:
                    topUps.totalTopUps || 0,

                topUpTransactions:
                    topUps.transactionCount || 0,

                totalProviderWalletBalance:
                    wallets.totalWalletBalance || 0,

                outstandingProviderBalance:
                    wallets.outstandingProviderBalance || 0,

                totalProviders:
                    wallets.providerCount || 0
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


// GET MONTHLY COMMISSION REPORT
const getMonthlyCommissionReport = async (req, res) => {
    try {
        if (!isValidAdminId(req.user.id)) {
            return res.status(401).json({
                success: false,
                message: "Invalid admin account."
            });
        }

        const currentYear = getCurrentSriLankaYear();

        const year = req.query.year === undefined
            ? currentYear
            : Number(req.query.year);

        if (
            !Number.isInteger(year) ||
            year < 2000 ||
            year > 2100 ||
            (
                req.query.year !== undefined &&
                !/^\d{4}$/.test(req.query.year)
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid year between 2000 and 2100."
            });
        }

        // Sri Lanka is UTC+05:30.
        // Calculate calendar-year boundaries using Colombo midnight.
        const sriLankaOffsetMinutes = 330;

        const startDate = new Date(
            Date.UTC(year, 0, 1) -
            sriLankaOffsetMinutes * 60 * 1000
        );

        const endDate = new Date(
            Date.UTC(year + 1, 0, 1) -
            sriLankaOffsetMinutes * 60 * 1000
        );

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
                            timezone: TIME_ZONE
                        }
                    },

                    totalCommission: {
                        $sum: "$amount"
                    },

                    transactionCount: {
                        $sum: 1
                    }
                }
            },
            {
                $sort: {
                    _id: 1
                }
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

        // Always return all 12 months
        const monthlyMap = new Map(
            monthlyReport.map(item => [
                item.month,
                item
            ])
        );

        const months = Array.from(
            { length: 12 },
            (_, index) => {
                const monthNumber = index + 1;
                const existing = monthlyMap.get(monthNumber);

                return {
                    month: monthNumber,

                    totalCommission:
                        existing?.totalCommission || 0,

                    transactionCount:
                        existing?.transactionCount || 0
                };
            }
        );

        const yearlyTotal = months.reduce(
            (total, item) =>
                total + item.totalCommission,
            0
        );

        const yearlyTransactionCount = months.reduce(
            (total, item) =>
                total + item.transactionCount,
            0
        );

        return res.status(200).json({
            success: true,
            year,
            timezone: TIME_ZONE,
            yearlyTotal,
            yearlyTransactionCount,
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


// GET COMMISSION AND WALLET DETAILS FOR EACH PROVIDER
const getProviderCommissionReport = async (req, res) => {
    try {
        if (!isValidAdminId(req.user.id)) {
            return res.status(401).json({
                success: false,
                message: "Invalid admin account."
            });
        }

        const page = req.query.page === undefined
            ? 1
            : Number(req.query.page);

        const limit = req.query.limit === undefined
            ? DEFAULT_PAGE_SIZE
            : Number(req.query.limit);

        if (
            !Number.isSafeInteger(page) ||
            page < 1 ||
            !Number.isSafeInteger(limit) ||
            limit < 1 ||
            limit > MAX_PAGE_SIZE
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid pagination values."
            });
        }

        const skip = (page - 1) * limit;

        if (!Number.isSafeInteger(skip)) {
            return res.status(400).json({
                success: false,
                message: "Invalid pagination values."
            });
        }

        const result = await Provider.aggregate([
            // Calculate actual commission from transaction ledger
            {
                $lookup: {
                    from: "wallettransactions",

                    let: {
                        providerId: "$_id"
                    },

                    pipeline: [
                        {
                            $match: {
                                $expr: {
                                    $and: [
                                        {
                                            $eq: [
                                                "$provider",
                                                "$$providerId"
                                            ]
                                        },
                                        {
                                            $eq: [
                                                "$type",
                                                "commission"
                                            ]
                                        },
                                        {
                                            $eq: [
                                                "$direction",
                                                "debit"
                                            ]
                                        }
                                    ]
                                }
                            }
                        },
                        {
                            $group: {
                                _id: null,

                                totalCommission: {
                                    $sum: "$amount"
                                },

                                commissionCount: {
                                    $sum: 1
                                }
                            }
                        }
                    ],

                    as: "commissionData"
                }
            },

            // Explicitly expose only admin-report fields
            {
                $project: {
                    name: 1,
                    phone: 1,
                    businessName: 1,

                    walletBalance: {
                        $ifNull: [
                            "$walletBalance",
                            0
                        ]
                    },

                    totalWalletTopUps: {
                        $ifNull: [
                            "$totalWalletTopUps",
                            0
                        ]
                    },

                    isActive: 1,

                    totalCommissionPaid: {
                        $ifNull: [
                            {
                                $arrayElemAt: [
                                    "$commissionData.totalCommission",
                                    0
                                ]
                            },
                            0
                        ]
                    },

                    commissionTransactions: {
                        $ifNull: [
                            {
                                $arrayElemAt: [
                                    "$commissionData.commissionCount",
                                    0
                                ]
                            },
                            0
                        ]
                    }
                }
            },

            // Highest commission first
            {
                $sort: {
                    totalCommissionPaid: -1,
                    _id: 1
                }
            },

            // Paginate results
            {
                $facet: {
                    metadata: [
                        {
                            $count: "totalProviders"
                        }
                    ],

                    providers: [
                        {
                            $skip: skip
                        },
                        {
                            $limit: limit
                        }
                    ]
                }
            }
        ]);

        const report = result[0] || {};

        const providers = report.providers || [];

        const totalProviders =
            report.metadata?.[0]?.totalProviders || 0;

        const totalPages = Math.ceil(
            totalProviders / limit
        );

        return res.status(200).json({
            success: true,

            pagination: {
                currentPage: page,
                pageSize: limit,
                totalProviders,
                totalPages,
                hasNextPage: page < totalPages,
                hasPreviousPage: page > 1
            },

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
