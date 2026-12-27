
const mongoose = require("mongoose");

const User = require("../models/User");
const Provider = require("../models/Provider");
const Booking = require("../models/Booking");
const BookingCommission = require("../models/BookingCommission");
const CommissionPayment = require("../models/CommissionPayment");

const TIME_ZONE = "Asia/Colombo";

const BOOKING_STATUSES = [
    "pending",
    "accepted",
    "rejected",
    "in_progress",
    "awaiting_price_confirmation",
    "price_disputed",
    "completed",
    "cancelled"
];

const getAdminId = (req) =>
    req.user?.id || req.user?._id || req.user?.userId;

const validAdmin = (id) => mongoose.isValidObjectId(id);

const escapeRegex = (value) =>
    value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// SRI LANKA DATE HELPERS

const parseDate = (value) => {
    if (
        typeof value !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value)
    ) {
        return null;
    }

    const [year, month, day] = value.split("-").map(Number);

    const date = new Date(0);
    date.setUTCFullYear(year, month - 1, day);
    date.setUTCHours(0, 0, 0, 0);

    if (
        date.getUTCFullYear() !== year ||
        date.getUTCMonth() !== month - 1 ||
        date.getUTCDate() !== day
    ) {
        return null;
    }

    return new Date(date.getTime() - 330 * 60 * 1000);
};

const getNextDate = (date) =>
    new Date(date.getTime() + 86400000);

const getCurrentSriLankaDate = () => {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: TIME_ZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).formatToParts(new Date());

    const values = {};

    parts.forEach((part) => {
        values[part.type] = part.value;
    });

    return `${values.year}-${values.month}-${values.day}`;
};

const getDateRange = (from, to) => {
    const start = from ? parseDate(from) : null;
    const end = to ? parseDate(to) : null;

    if (from && !start) {
        throw new Error("Invalid start date. Use YYYY-MM-DD.");
    }

    if (to && !end) {
        throw new Error("Invalid end date. Use YYYY-MM-DD.");
    }

    if (start && end && start > end) {
        throw new Error("Start date cannot be after end date.");
    }

    return {
        startDate: start,
        endDate: end ? getNextDate(end) : null
    };
};

const addDateFilter = (filter, field, range) => {
    if (range.startDate || range.endDate) {
        filter[field] = {};

        if (range.startDate) {
            filter[field].$gte = range.startDate;
        }

        if (range.endDate) {
            filter[field].$lt = range.endDate;
        }
    }

    return filter;
};

const getDateExpression = (field) => ({
    $dateToString: {
        format: "%Y-%m-%d",
        date: `$${field}`,
        timezone: TIME_ZONE
    }
});

const getMonthExpression = (field) => ({
    $dateToString: {
        format: "%Y-%m",
        date: `$${field}`,
        timezone: TIME_ZONE
    }
});

const sendError = (res, error, label) => {
    console.error(`${label}:`, error);

    const clientErrors = [
        "Invalid start date. Use YYYY-MM-DD.",
        "Invalid end date. Use YYYY-MM-DD.",
        "Start date cannot be after end date."
    ];

    if (clientErrors.includes(error.message)) {
        return res.status(400).json({
            success: false,
            message: error.message
        });
    }

    return res.status(500).json({
        success: false,
        message: "Unable to generate report."
    });
};
// ========================================
// GET COMPLETE ADMIN REPORT

exports.getAdminReports = async (req, res) => {
    try {
        if (!validAdmin(getAdminId(req))) {
            return res.status(401).json({
                success: false,
                message: "Invalid admin account."
            });
        }

        const {
            from,
            to,
            reportType = "all",
            bookingStatus,
            providerStatus,
            search
        } = req.query;

        const allowedTypes = [
            "all",
            "customers",
            "providers",
            "bookings",
            "commissions"
        ];

        if (!allowedTypes.includes(reportType)) {
            return res.status(400).json({
                success: false,
                message: "Invalid report type."
            });
        }

        if (
            bookingStatus &&
            bookingStatus !== "all" &&
            !BOOKING_STATUSES.includes(bookingStatus)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid booking status."
            });
        }

        if (
            providerStatus &&
            providerStatus !== "all" &&
            !["pending", "approved", "rejected"].includes(providerStatus)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid provider status."
            });
        }

        if (
            search !== undefined &&
            (
                typeof search !== "string" ||
                search.trim().length > 100
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid search value."
            });
        }

        const range = getDateRange(from, to);

        const searchRegex = search?.trim()
            ? new RegExp(escapeRegex(search.trim()), "i")
            : null;

        const includeCustomers =
            reportType === "all" || reportType === "customers";

        const includeProviders =
            reportType === "all" || reportType === "providers";

        const includeBookings =
            reportType === "all" || reportType === "bookings";

        const includeCommissions =
            reportType === "all" || reportType === "commissions";

        const customerFilter = { role: "customer" };

        addDateFilter(customerFilter, "createdAt", range);

        if (searchRegex) {
            customerFilter.$or = [
                { name: searchRegex },
                { phone: searchRegex },
                { email: searchRegex }
            ];
        }

        const providerFilter = {};

        addDateFilter(providerFilter, "createdAt", range);

        if (providerStatus && providerStatus !== "all") {
            providerFilter.verificationStatus = providerStatus;
        }

        if (searchRegex) {
            providerFilter.$or = [
                { name: searchRegex },
                { phone: searchRegex },
                { businessName: searchRegex }
            ];
        }

        const bookingFilter = {};

        addDateFilter(bookingFilter, "createdAt", range);

        if (bookingStatus && bookingStatus !== "all") {
            bookingFilter.status = bookingStatus;
        }

        if (searchRegex) {
            bookingFilter.$or = [
                { bookingNumber: searchRegex },
                { customerName: searchRegex },
                { customerPhone: searchRegex },
                { vehicleNumber: searchRegex }
            ];
        }

        const [
            customerSummary,
            customerGrowth,
            recentCustomers,

            providerSummary,
            providerGrowth,
            recentProviders,

            bookingSummary,
            bookingGrowth,
            providerPerformance,
            customerActivity,

            commissionEarned,
            commissionCollected,
            commissionGrowth
        ] = await Promise.all([

            // CUSTOMER SUMMARY
            includeCustomers
                ? User.aggregate([
                    { $match: customerFilter },
                    {
                        $group: {
                            _id: null,
                            totalCustomers: { $sum: 1 },
                            blockedCustomers: {
                                $sum: {
                                    $cond: ["$isBlocked", 1, 0]
                                }
                            },
                            activeCustomers: {
                                $sum: {
                                    $cond: [
                                        { $ne: ["$isBlocked", true] },
                                        1,
                                        0
                                    ]
                                }
                            }
                        }
                    }
                ])
                : [],

            // CUSTOMER GROWTH
            includeCustomers
                ? User.aggregate([
                    { $match: customerFilter },
                    {
                        $group: {
                            _id: getDateExpression("createdAt"),
                            registrations: { $sum: 1 }
                        }
                    },
                    { $sort: { _id: 1 } }
                ])
                : [],

            includeCustomers
                ? User.find(customerFilter)
                    .select("name phone email isBlocked createdAt")
                    .sort({ createdAt: -1 })
                    .limit(10)
                    .lean()
                : [],

            // PROVIDER SUMMARY
            includeProviders
                ? Provider.aggregate([
                    { $match: providerFilter },
                    {
                        $group: {
                            _id: null,
                            totalProviders: { $sum: 1 },
                            approved: {
                                $sum: {
                                    $cond: [
                                        { $eq: ["$verificationStatus", "approved"] },
                                        1,
                                        0
                                    ]
                                }
                            },
                            pending: {
                                $sum: {
                                    $cond: [
                                        { $eq: ["$verificationStatus", "pending"] },
                                        1,
                                        0
                                    ]
                                }
                            },
                            rejected: {
                                $sum: {
                                    $cond: [
                                        { $eq: ["$verificationStatus", "rejected"] },
                                        1,
                                        0
                                    ]
                                }
                            },
                            blocked: {
                                $sum: {
                                    $cond: ["$isBlocked", 1, 0]
                                }
                            },
                            suspended: {
                                $sum: {
                                    $cond: [
                                        { $eq: ["$adminAccessStatus", "suspended"] },
                                        1,
                                        0
                                    ]
                                }
                            }
                        }
                    }
                ])
                : [],

            // PROVIDER GROWTH
            includeProviders
                ? Provider.aggregate([
                    { $match: providerFilter },
                    {
                        $group: {
                            _id: getDateExpression("createdAt"),
                            registrations: { $sum: 1 }
                        }
                    },
                    { $sort: { _id: 1 } }
                ])
                : [],

            includeProviders
                ? Provider.find(providerFilter)
                    .select("name phone businessName verificationStatus isActive isBlocked createdAt")
                    .sort({ createdAt: -1 })
                    .limit(10)
                    .lean()
                : [],

            // BOOKING STATUS SUMMARY
            includeBookings
                ? Booking.aggregate([
                    { $match: bookingFilter },
                    {
                        $group: {
                            _id: "$status",
                            count: { $sum: 1 }
                        }
                    }
                ])
                : [],

            // BOOKING GROWTH
            includeBookings
                ? Booking.aggregate([
                    { $match: bookingFilter },
                    {
                        $group: {
                            _id: getDateExpression("createdAt"),
                            bookings: { $sum: 1 }
                        }
                    },
                    { $sort: { _id: 1 } }
                ])
                : [],

            // PROVIDER PERFORMANCE
            includeBookings
                ? Booking.aggregate([
                    { $match: bookingFilter },
                    {
                        $group: {
                            _id: "$provider",
                            totalBookings: { $sum: 1 },
                            completedBookings: {
                                $sum: {
                                    $cond: [
                                        { $eq: ["$status", "completed"] },
                                        1,
                                        0
                                    ]
                                }
                            }
                        }
                    },
                    {
                        $lookup: {
                            from: "providers",
                            localField: "_id",
                            foreignField: "_id",
                            as: "provider"
                        }
                    },
                    { $unwind: "$provider" },
                    {
                        $project: {
                            name: "$provider.name",
                            businessName: "$provider.businessName",
                            phone: "$provider.phone",
                            totalBookings: 1,
                            completedBookings: 1
                        }
                    },
                    { $sort: { completedBookings: -1, totalBookings: -1 } },
                    { $limit: 10 }
                ])
                : [],

            // CUSTOMER ACTIVITY
            includeBookings
                ? Booking.aggregate([
                    { $match: bookingFilter },
                    {
                        $group: {
                            _id: "$customerPhone",
                            customerName: { $first: "$customerName" },
                            totalBookings: { $sum: 1 },
                            completedBookings: {
                                $sum: {
                                    $cond: [
                                        { $eq: ["$status", "completed"] },
                                        1,
                                        0
                                    ]
                                }
                            }
                        }
                    },
                    { $sort: { totalBookings: -1 } },
                    { $limit: 10 }
                ])
                : [],

            // COMMISSION EARNED
            includeCommissions
                ? BookingCommission.aggregate([
                    {
                        $match: {
                            status: { $ne: "cancelled" },
                            ...(range.startDate || range.endDate
                                ? {
                                    confirmedAt: {
                                        ...(range.startDate ? { $gte: range.startDate } : {}),
                                        ...(range.endDate ? { $lt: range.endDate } : {})
                                    }
                                }
                                : {})
                        }
                    },
                    {
                        $group: {
                            _id: null,
                            totalCommissionEarned: {
                                $sum: "$commissionAmount"
                            },
                            totalServiceValue: {
                                $sum: "$servicePrice"
                            },
                            transactions: { $sum: 1 }
                        }
                    }
                ])
                : [],

            // COMMISSION COLLECTED
            includeCommissions
                ? CommissionPayment.aggregate([
                    {
                        $match: {
                            status: "approved",
                            ...(range.startDate || range.endDate
                                ? {
                                    reviewedAt: {
                                        ...(range.startDate ? { $gte: range.startDate } : {}),
                                        ...(range.endDate ? { $lt: range.endDate } : {})
                                    }
                                }
                                : {})
                        }
                    },
                    {
                        $group: {
                            _id: null,
                            commissionCollected: { $sum: "$amount" },
                            transactions: { $sum: 1 }
                        }
                    }
                ])
                : [],

            // MONTHLY COMMISSION GROWTH
            includeCommissions
                ? BookingCommission.aggregate([
                    {
                        $match: {
                            status: { $ne: "cancelled" },
                            ...(range.startDate || range.endDate
                                ? {
                                    confirmedAt: {
                                        ...(range.startDate ? { $gte: range.startDate } : {}),
                                        ...(range.endDate ? { $lt: range.endDate } : {})
                                    }
                                }
                                : {})
                        }
                    },
                    {
                        $group: {
                            _id: getMonthExpression("confirmedAt"),
                            commissionEarned: { $sum: "$commissionAmount" }
                        }
                    },
                    { $sort: { _id: 1 } }
                ])
                : []
        ]);

        const customers = customerSummary[0] || {};
        const providers = providerSummary[0] || {};
        const earned = commissionEarned[0] || {};
        const collected = commissionCollected[0] || {};

        const bookings = {
            totalBookings: 0,
            pending: 0,
            accepted: 0,
            rejected: 0,
            in_progress: 0,
            awaiting_price_confirmation: 0,
            price_disputed: 0,
            completed: 0,
            cancelled: 0
        };

        bookingSummary.forEach((item) => {
            if (Object.prototype.hasOwnProperty.call(bookings, item._id)) {
                bookings[item._id] = item.count;
                bookings.totalBookings += item.count;
            }
        });

        const totalEarned = Number(earned.totalCommissionEarned || 0);
        const totalCollected = Number(collected.commissionCollected || 0);

        return res.status(200).json({
            success: true,
            timezone: TIME_ZONE,
            filters: {
                from: from || null,
                to: to || null,
                reportType,
                bookingStatus: bookingStatus || "all",
                providerStatus: providerStatus || "all",
                search: search || ""
            },

            summary: {
                customers: {
                    total: customers.totalCustomers || 0,
                    active: customers.activeCustomers || 0,
                    blocked: customers.blockedCustomers || 0
                },

                providers: {
                    total: providers.totalProviders || 0,
                    approved: providers.approved || 0,
                    pending: providers.pending || 0,
                    rejected: providers.rejected || 0,
                    blocked: providers.blocked || 0,
                    suspended: providers.suspended || 0
                },

                bookings,

                commissions: {
                    earned: totalEarned,
                    collected: totalCollected,
                    outstanding: Math.max(0, totalEarned - totalCollected),
                    totalServiceValue: earned.totalServiceValue || 0,
                    earnedTransactions: earned.transactions || 0,
                    paymentTransactions: collected.transactions || 0
                }
            },

            charts: {
                customerGrowth: customerGrowth.map((item) => ({
                    date: item._id,
                    registrations: item.registrations
                })),

                providerGrowth: providerGrowth.map((item) => ({
                    date: item._id,
                    registrations: item.registrations
                })),

                bookingGrowth: bookingGrowth.map((item) => ({
                    date: item._id,
                    bookings: item.bookings
                })),

                commissionGrowth: commissionGrowth.map((item) => ({
                    month: item._id,
                    commissionEarned: item.commissionEarned
                }))
            },

            providerPerformance,
            customerActivity,

            recentCustomers,
            recentProviders
        });

    } catch (error) {
        return sendError(res, error, "Admin reports error");
    }
};

// GET REPORT FILTER OPTIONS

exports.getReportFilterOptions = async (req, res) => {
    try {
        if (!validAdmin(getAdminId(req))) {
            return res.status(401).json({
                success: false,
                message: "Invalid admin account."
            });
        }

        return res.status(200).json({
            success: true,
            timezone: TIME_ZONE,
            currentDate: getCurrentSriLankaDate(),
            bookingStatuses: BOOKING_STATUSES,
            providerStatuses: [
                "pending",
                "approved",
                "rejected"
            ],
            reportTypes: [
                "all",
                "customers",
                "providers",
                "bookings",
                "commissions"
            ]
        });

    } catch (error) {
        console.error("Report filter options error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve report filter options."
        });
    }
};
