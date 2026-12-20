
const mongoose = require("mongoose");

const Booking = require("../models/Booking");
const Provider = require("../models/Provider");

const VALID_STATUSES = [
    "pending",
    "accepted",
    "rejected",
    "in_progress",
    "awaiting_price_confirmation",
    "price_disputed",
    "completed",
    "cancelled"
];

const escapeRegex = (value) => {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

const parseSriLankaDate = (value) => {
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

const getNextSriLankaDate = (date) => {
    return new Date(date.getTime() + 24 * 60 * 60 * 1000);
};


// GET ALL BOOKINGS - ADMIN

exports.getAllBookings = async (req, res) => {
    try {
        const {
            status,
            search,
            startDate,
            endDate,
            page = "1",
            limit = "10",
            sort = "newest"
        } = req.query;

        const filter = {};

        // Status filter
        if (status !== undefined && status !== "all") {
            if (
                typeof status !== "string" ||
                !VALID_STATUSES.includes(status)
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid booking status."
                });
            }

            filter.status = status;
        }

        // Search filter
        if (search !== undefined) {
            if (
                typeof search !== "string" ||
                search.trim().length === 0 ||
                search.trim().length > 100
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid search value."
                });
            }

            const keyword = escapeRegex(search.trim());

            // Search providers as well
            const matchingProviders = await Provider.find({
                $or: [
                    { name: { $regex: keyword, $options: "i" } },
                    { businessName: { $regex: keyword, $options: "i" } },
                    { phone: { $regex: keyword, $options: "i" } }
                ]
            }).select("_id");

            const providerIds = matchingProviders.map(
                (provider) => provider._id
            );

            filter.$or = [
                { bookingNumber: { $regex: keyword, $options: "i" } },
                { customerName: { $regex: keyword, $options: "i" } },
                { customerPhone: { $regex: keyword, $options: "i" } },
                { vehicleNumber: { $regex: keyword, $options: "i" } },
                { vehicleType: { $regex: keyword, $options: "i" } },
                { locationAddress: { $regex: keyword, $options: "i" } }
            ];

            if (providerIds.length > 0) {
                filter.$or.push({
                    provider: { $in: providerIds }
                });
            }

            if (mongoose.isValidObjectId(search.trim())) {
                filter.$or.push({
                    _id: new mongoose.Types.ObjectId(search.trim())
                });
            }
        }

        // Date filters
        if (startDate !== undefined || endDate !== undefined) {
            const dateFilter = {};

            if (startDate !== undefined) {
                const start = parseSriLankaDate(startDate);

                if (!start) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid start date. Use YYYY-MM-DD."
                    });
                }

                dateFilter.$gte = start;
            }

            if (endDate !== undefined) {
                const end = parseSriLankaDate(endDate);

                if (!end) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid end date. Use YYYY-MM-DD."
                    });
                }

                dateFilter.$lt = getNextSriLankaDate(end);
            }

            if (
                dateFilter.$gte &&
                dateFilter.$lt &&
                dateFilter.$gte >= dateFilter.$lt
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Start date cannot be after end date."
                });
            }

            filter.createdAt = dateFilter;
        }

        // Pagination
        const currentPage = Number(page);
        const pageSize = Number(limit);

        if (
            !Number.isSafeInteger(currentPage) ||
            currentPage < 1 ||
            !Number.isSafeInteger(pageSize) ||
            pageSize < 1 ||
            pageSize > 100
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid pagination values."
            });
        }

        // Sorting
        if (!["newest", "oldest"].includes(sort)) {
            return res.status(400).json({
                success: false,
                message: "Invalid sorting option."
            });
        }

        const totalBookings = await Booking.countDocuments(filter);

        const bookings = await Booking.find(filter)
            .populate(
                "provider",
                "name businessName phone averageRating"
            )
            .populate(
                "service",
                "serviceName category basePrice priceType"
            )
            .sort({
                createdAt: sort === "newest" ? -1 : 1,
                _id: sort === "newest" ? -1 : 1
            })
            .skip((currentPage - 1) * pageSize)
            .limit(pageSize)
            .lean();

        return res.status(200).json({
            success: true,
            count: bookings.length,
            pagination: {
                currentPage,
                pageSize,
                totalBookings,
                totalPages: Math.ceil(totalBookings / pageSize),
                hasNextPage: currentPage * pageSize < totalBookings,
                hasPreviousPage: currentPage > 1
            },
            bookings
        });

    } catch (error) {
        console.error("Admin get all bookings error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve bookings."
        });
    }
};


// GET SINGLE BOOKING DETAILS - ADMIN
exports.getAdminBookingDetails = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid booking ID."
            });
        }

        const booking = await Booking.findById(id)
            .populate(
                "provider",
                "name businessName phone email businessAddress averageRating"
            )
            .populate(
                "service",
                "serviceName category description basePrice priceType"
            )
            .lean();

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "Booking not found."
            });
        }

        return res.status(200).json({
            success: true,
            booking
        });

    } catch (error) {
        console.error("Admin get booking details error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve booking details."
        });
    }
};


// GET BOOKING STATISTICS - ADMIN

exports.getAdminBookingStatistics = async (req, res) => {
    try {
        const results = await Booking.aggregate([
            {
                $group: {
                    _id: "$status",
                    count: { $sum: 1 }
                }
            }
        ]);

        const statistics = {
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

        results.forEach((item) => {
            if (
                Object.prototype.hasOwnProperty.call(
                    statistics,
                    item._id
                )
            ) {
                statistics[item._id] = item.count;
                statistics.totalBookings += item.count;
            }
        });

        return res.status(200).json({
            success: true,
            statistics
        });

    } catch (error) {
        console.error("Admin booking statistics error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve booking statistics."
        });
    }
};
