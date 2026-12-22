const mongoose = require("mongoose");

const WalletTransaction = require("../models/WalletTransaction");
const BookingCommission = require("../models/BookingCommission");
const CommissionPayment = require("../models/CommissionPayment");
const CommissionInvoice = require("../models/CommissionInvoice");
const Provider = require("../models/Provider");

const TIME_ZONE = "Asia/Colombo";
const DEFAULT_PAGE_SIZE = 10;
const MAX_PAGE_SIZE = 100;

const getAdminId = (req) =>
    req.user?.id || req.user?._id || req.user?.userId;

const isValidAdminId = (id) =>
    mongoose.isValidObjectId(id);

const getCurrentSriLankaYear = () =>
    Number(
        new Intl.DateTimeFormat("en-US", {
            timeZone: TIME_ZONE,
            year: "numeric"
        }).format(new Date())
    );

const getYearRange = (year) => ({
    startDate: new Date(
        Date.UTC(year, 0, 1) - 330 * 60 * 1000
    ),
    endDate: new Date(
        Date.UTC(year + 1, 0, 1) - 330 * 60 * 1000
    )
});

const emptyMonthlyData = () =>
    Array.from({ length: 12 }, (_, index) => ({
        month: index + 1,
        totalCommission: 0,
        totalCommissionEarned: 0,
        commissionCollected: 0,
        outstandingCommission: 0,
        earnedTransactions: 0,
        paymentTransactions: 0
    }));


// ========================================
// GET OVERALL COMMISSION AND WALLET SUMMARY
// ========================================

const getCommissionSummary = async (req, res) => {
    try {
        if (!isValidAdminId(getAdminId(req))) {
            return res.status(401).json({
                success: false,
                message: "Invalid admin account."
            });
        }

        const now = new Date();

        const [
            earnedResult,
            collectedResult,
            overdueResult,
            topUpResult,
            providerWallets
        ] = await Promise.all([

            // All earned commissions, including unbilled commissions.
            BookingCommission.aggregate([
                {
                    $match: {
                        status: { $ne: "cancelled" }
                    }
                },
                {
                    $group: {
                        _id: null,
                        totalCommissionEarned: {
                            $sum: "$commissionAmount"
                        },
                        commissionTransactions: {
                            $sum: 1
                        },
                        totalServiceValue: {
                            $sum: "$servicePrice"
                        }
                    }
                }
            ]),

            // Only payments approved by admin count as collected.
            CommissionPayment.aggregate([
                {
                    $match: {
                        status: "approved"
                    }
                },
                {
                    $group: {
                        _id: null,
                        commissionCollected: {
                            $sum: "$amount"
                        },
                        approvedPaymentCount: {
                            $sum: 1
                        }
                    }
                }
            ]),

            // Invoices with an outstanding balance and a passed due date.
            CommissionInvoice.aggregate([
                {
                    $match: {
                        outstandingAmount: { $gt: 0 },
                        dueDate: { $lt: now }
                    }
                },
                {
                    $group: {
                        _id: null,
                        overdueInvoices: {
                            $sum: 1
                        },
                        overdueAmount: {
                            $sum: "$outstandingAmount"
                        }
                    }
                }
            ]),

            // Keep the existing wallet top-up report.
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

            // Keep the existing provider wallet summary.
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

        const earned = earnedResult[0] || {};
        const collected = collectedResult[0] || {};
        const overdue = overdueResult[0] || {};
        const topUps = topUpResult[0] || {};
        const wallets = providerWallets[0] || {};

        const totalCommissionEarned =
            Number(earned.totalCommissionEarned || 0);

        const commissionCollected =
            Number(collected.commissionCollected || 0);

        // Unbilled commissions are also included in outstanding.
        const outstandingCommission = Math.max(
            0,
            totalCommissionEarned - commissionCollected
        );

        return res.status(200).json({
            success: true,
            report: {
                totalCommissionEarned,
                commissionCollected,
                outstandingCommission,

                commissionTransactions:
                    earned.commissionTransactions || 0,

                approvedPaymentCount:
                    collected.approvedPaymentCount || 0,

                totalServiceValue:
                    earned.totalServiceValue || 0,

                overdueInvoices:
                    overdue.overdueInvoices || 0,

                overdueAmount:
                    overdue.overdueAmount || 0,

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


// ========================================
// GET MONTHLY COMMISSION REPORT
// ========================================

const getMonthlyCommissionReport = async (req, res) => {
    try {
        if (!isValidAdminId(getAdminId(req))) {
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

        const { startDate, endDate } = getYearRange(year);

        const [earnedReport, collectedReport] = await Promise.all([

            // Earned commission by booking confirmation month.
            BookingCommission.aggregate([
                {
                    $match: {
                        status: { $ne: "cancelled" },
                        confirmedAt: {
                            $gte: startDate,
                            $lt: endDate
                        }
                    }
                },
                {
                    $group: {
                        _id: {
                            $month: {
                                date: "$confirmedAt",
                                timezone: TIME_ZONE
                            }
                        },
                        totalCommissionEarned: {
                            $sum: "$commissionAmount"
                        },
                        earnedTransactions: {
                            $sum: 1
                        }
                    }
                }
            ]),

            // Collected commission by admin approval date.
            CommissionPayment.aggregate([
                {
                    $match: {
                        status: "approved",
                        reviewedAt: {
                            $gte: startDate,
                            $lt: endDate
                        }
                    }
                },
                {
                    $group: {
                        _id: {
                            $month: {
                                date: "$reviewedAt",
                                timezone: TIME_ZONE
                            }
                        },
                        commissionCollected: {
                            $sum: "$amount"
                        },
                        paymentTransactions: {
                            $sum: 1
                        }
                    }
                }
            ])
        ]);

        const months = emptyMonthlyData();

        earnedReport.forEach((item) => {
            const month = months[item._id - 1];

            if (month) {
                month.totalCommissionEarned =
                    item.totalCommissionEarned || 0;

                month.totalCommission =
                    item.totalCommissionEarned || 0;

                month.earnedTransactions =
                    item.earnedTransactions || 0;
            }
        });

        collectedReport.forEach((item) => {
            const month = months[item._id - 1];

            if (month) {
                month.commissionCollected =
                    item.commissionCollected || 0;

                month.paymentTransactions =
                    item.paymentTransactions || 0;
            }
        });

        months.forEach((month) => {
            month.outstandingCommission = Math.max(
                0,
                month.totalCommissionEarned -
                month.commissionCollected
            );
        });

        const yearlyTotal = months.reduce(
            (sum, item) => sum + item.totalCommissionEarned,
            0
        );

        const yearlyCollected = months.reduce(
            (sum, item) => sum + item.commissionCollected,
            0
        );

        const yearlyTransactionCount = months.reduce(
            (sum, item) => sum + item.earnedTransactions,
            0
        );

        return res.status(200).json({
            success: true,
            year,
            timezone: TIME_ZONE,
            yearlyTotal,
            yearlyCollected,
            yearlyOutstanding: Math.max(
                0,
                yearlyTotal - yearlyCollected
            ),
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


// ========================================
// GET COMMISSION AND WALLET DETAILS PER PROVIDER
// ========================================

const getProviderCommissionReport = async (req, res) => {
    try {
        if (!isValidAdminId(getAdminId(req))) {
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
            {
                $lookup: {
                    from: "bookingcommissions",
                    let: { providerId: "$_id" },
                    pipeline: [
                        {
                            $match: {
                                $expr: {
                                    $and: [
                                        { $eq: ["$provider", "$$providerId"] },
                                        { $ne: ["$status", "cancelled"] }
                                    ]
                                }
                            }
                        },
                        {
                            $group: {
                                _id: null,
                                totalCommissionEarned: {
                                    $sum: "$commissionAmount"
                                },
                                commissionCount: {
                                    $sum: 1
                                }
                            }
                        }
                    ],
                    as: "earnedData"
                }
            },
            {
                $lookup: {
                    from: "commissionpayments",
                    let: { providerId: "$_id" },
                    pipeline: [
                        {
                            $match: {
                                $expr: {
                                    $and: [
                                        { $eq: ["$provider", "$$providerId"] },
                                        { $eq: ["$status", "approved"] }
                                    ]
                                }
                            }
                        },
                        {
                            $group: {
                                _id: null,
                                commissionCollected: {
                                    $sum: "$amount"
                                },
                                paymentCount: {
                                    $sum: 1
                                }
                            }
                        }
                    ],
                    as: "collectedData"
                }
            },
            {
                $addFields: {
                    totalCommissionEarned: {
                        $ifNull: [
                            { $arrayElemAt: ["$earnedData.totalCommissionEarned", 0] },
                            0
                        ]
                    },
                    commissionCollected: {
                        $ifNull: [
                            { $arrayElemAt: ["$collectedData.commissionCollected", 0] },
                            0
                        ]
                    },
                    commissionTransactions: {
                        $ifNull: [
                            { $arrayElemAt: ["$earnedData.commissionCount", 0] },
                            0
                        ]
                    },
                    approvedPaymentCount: {
                        $ifNull: [
                            { $arrayElemAt: ["$collectedData.paymentCount", 0] },
                            0
                        ]
                    }
                }
            },
            {
                $addFields: {
                    outstandingCommission: {
                        $max: [
                            0,
                            {
                                $subtract: [
                                    "$totalCommissionEarned",
                                    "$commissionCollected"
                                ]
                            }
                        ]
                    }
                }
            },
            {
                $project: {
                    name: 1,
                    phone: 1,
                    email: 1,
                    businessName: 1,
                    isActive: 1,

                    walletBalance: {
                        $ifNull: ["$walletBalance", 0]
                    },

                    totalWalletTopUps: {
                        $ifNull: ["$totalWalletTopUps", 0]
                    },

                    totalCommissionEarned: 1,
                    commissionCollected: 1,
                    outstandingCommission: 1,
                    commissionTransactions: 1,
                    approvedPaymentCount: 1
                }
            },
            {
                $sort: {
                    totalCommissionEarned: -1,
                    _id: 1
                }
            },
            {
                $facet: {
                    metadata: [
                        { $count: "totalProviders" }
                    ],
                    providers: [
                        { $skip: skip },
                        { $limit: limit }
                    ]
                }
            }
        ]);

        const report = result[0] || {};
        const providers = report.providers || [];

        const totalProviders =
            report.metadata?.[0]?.totalProviders || 0;

        const totalPages = Math.ceil(totalProviders / limit);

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


// ========================================
// GET INDIVIDUAL BOOKING COMMISSION RECORDS
// ========================================

const getCommissionRecords = async (req, res) => {
    try {
        if (!isValidAdminId(getAdminId(req))) {
            return res.status(401).json({
                success: false,
                message: "Invalid admin account."
            });
        }

        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(
            MAX_PAGE_SIZE,
            Math.max(1, Number(req.query.limit) || 20)
        );

        const filter = {
            status: { $ne: "cancelled" }
        };

        if (req.query.status) {
            const allowedStatuses = [
                "unbilled",
                "invoiced",
                "paid",
                "disputed"
            ];

            if (!allowedStatuses.includes(req.query.status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid commission status."
                });
            }

            filter.status = req.query.status;
        }

        if (req.query.providerId) {
            if (!mongoose.isValidObjectId(req.query.providerId)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid provider ID."
                });
            }

            filter.provider = req.query.providerId;
        }

        if (req.query.from || req.query.to) {
            filter.confirmedAt = {};

            if (req.query.from) {
                const from = new Date(req.query.from);

                if (Number.isNaN(from.getTime())) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid start date."
                    });
                }

                filter.confirmedAt.$gte = from;
            }

            if (req.query.to) {
                const to = new Date(req.query.to);

                if (Number.isNaN(to.getTime())) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid end date."
                    });
                }

                to.setHours(23, 59, 59, 999);
                filter.confirmedAt.$lte = to;
            }
        }

        const [records, total] = await Promise.all([
            BookingCommission.find(filter)
                .populate("provider", "name businessName phone email")
                .populate("booking")
                .populate(
                    "invoice",
                    "invoiceNumber status dueDate totalCommission outstandingAmount"
                )
                .sort({ confirmedAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),

            BookingCommission.countDocuments(filter)
        ]);

        return res.status(200).json({
            success: true,
            count: records.length,
            pagination: {
                currentPage: page,
                pageSize: limit,
                totalRecords: total,
                totalPages: Math.ceil(total / limit)
            },
            commissions: records
        });

    } catch (error) {
        console.error("Get commission records error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve commission records."
        });
    }
};


module.exports = {
    getCommissionSummary,
    getMonthlyCommissionReport,
    getProviderCommissionReport,
    getCommissionRecords
};