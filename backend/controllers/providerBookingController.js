
const mongoose = require("mongoose");

const Booking = require("../models/Booking");
const Provider = require("../models/Provider");

const {
    notifyCustomer
} = require("../services/notificationService");


// Validate MongoDB ObjectId
const isValidId = (id) => {
    return typeof id === "string" &&
        mongoose.isValidObjectId(id);
};


// Safely send customer notifications
const sendCustomerNotification = async (data) => {
    try {
        await notifyCustomer(data);
    } catch (error) {
        console.error("Customer notification error:", error);
    }
};


// Check whether provider is eligible to handle bookings
const getEligibleProvider = async (providerId) => {
    return Provider.findOne({
        _id: providerId,
        isPhoneVerified: true,
        verificationStatus: "approved",
        documentStatus: "approved",
        isVerified: true,
        isActive: true,
        adminAccessStatus: "allowed",
        isBlocked: false
    }).select("_id");
};


// Validate optional search filters
const validateOptionalQueryString = (
    value,
    fieldName,
    maxLength
) => {
    if (value === undefined) {
        return {
            valid: true,
            value: null
        };
    }

    if (
        typeof value !== "string" ||
        value.trim().length === 0 ||
        value.trim().length > maxLength
    ) {
        return {
            valid: false,
            message: `Invalid ${fieldName}.`
        };
    }

    return {
        valid: true,
        value: value.trim()
    };
};


// Escape special regex characters
const escapeRegex = (value) => {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};


// VIEW BOOKINGS RECEIVED BY LOGGED-IN PROVIDER

const getProviderBookings = async (req, res) => {
    try {
        const provider = await Provider.findById(req.user.id)
            .select("_id");

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider account not found."
            });
        }

        const {
            status,
            startDate,
            endDate,
            search,
            vehicleType,
            page = "1",
            limit = "10",
            sort = "newest"
        } = req.query;

        const filter = {
            provider: provider._id
        };

        // Validate status
        const validStatuses = [
            "pending",
            "accepted",
            "rejected",
            "in_progress",
            "awaiting_price_confirmation",
            "price_disputed",
            "completed",
            "cancelled"
        ];

        if (status !== undefined) {
            if (
                typeof status !== "string" ||
                !validStatuses.includes(status)
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid booking status."
                });
            }

            filter.status = status;
        }

        // Validate search
        const searchValidation = validateOptionalQueryString(
            search,
            "search value",
            100
        );

        if (!searchValidation.valid) {
            return res.status(400).json({
                success: false,
                message: searchValidation.message
            });
        }

        if (searchValidation.value) {
            const escapedSearch = escapeRegex(
                searchValidation.value
            );

            filter.$or = [
                {
                    bookingNumber: {
                        $regex: escapedSearch,
                        $options: "i"
                    }
                },
                {
                    customerName: {
                        $regex: escapedSearch,
                        $options: "i"
                    }
                },
                {
                    customerPhone: {
                        $regex: escapedSearch,
                        $options: "i"
                    }
                }
            ];
        }

        // Validate vehicle type
        const vehicleValidation = validateOptionalQueryString(
            vehicleType,
            "vehicle type",
            50
        );

        if (!vehicleValidation.valid) {
            return res.status(400).json({
                success: false,
                message: vehicleValidation.message
            });
        }

        if (vehicleValidation.value) {
            filter.vehicleType = {
                $regex: escapeRegex(vehicleValidation.value),
                $options: "i"
            };
        }

        // Validate dates
        if (
            startDate !== undefined ||
            endDate !== undefined
        ) {
            const dateFilter = {};

            const parseDate = (value) => {
                if (
                    typeof value !== "string" ||
                    !/^\d{4}-\d{2}-\d{2}$/.test(value)
                ) {
                    return null;
                }

                const date = new Date(`${value}T00:00:00`);

                if (
                    Number.isNaN(date.getTime()) ||
                    date.toISOString().slice(0, 10) !== value
                ) {
                    return null;
                }

                return date;
            };

            if (startDate !== undefined) {
                const start = parseDate(startDate);

                if (!start) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid start date. Use YYYY-MM-DD."
                    });
                }

                start.setHours(0, 0, 0, 0);
                dateFilter.$gte = start;
            }

            if (endDate !== undefined) {
                const end = parseDate(endDate);

                if (!end) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid end date. Use YYYY-MM-DD."
                    });
                }

                end.setHours(23, 59, 59, 999);
                dateFilter.$lte = end;
            }

            if (
                dateFilter.$gte &&
                dateFilter.$lte &&
                dateFilter.$gte > dateFilter.$lte
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Start date cannot be after end date."
                });
            }

            filter.createdAt = dateFilter;
        }

        // Validate pagination
        if (
            typeof page !== "string" ||
            typeof limit !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid pagination values."
            });
        }

        const currentPage = Number(page);
        const pageSize = Number(limit);

        const skip = (currentPage - 1) * pageSize;

        if (
            !Number.isSafeInteger(currentPage) ||
            currentPage < 1 ||
            !Number.isSafeInteger(pageSize) ||
            pageSize < 1 ||
            pageSize > 100 ||
            !Number.isSafeInteger(skip)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid pagination values."
            });
        }

        // Validate sorting
        if (
            typeof sort !== "string" ||
            !["newest", "oldest"].includes(sort)
        ) {
            return res.status(400).json({
                success: false,
                message: "Sort must be newest or oldest."
            });
        }

        const totalBookings = await Booking.countDocuments(filter);

        const bookings = await Booking.find(filter)
            .populate(
                "service",
                "serviceName category basePrice priceType"
            )
            .sort({
                createdAt: sort === "newest" ? -1 : 1,
                _id: sort === "newest" ? -1 : 1
            })
            .skip(skip)
            .limit(pageSize);

        return res.status(200).json({
            success: true,
            count: bookings.length,

            pagination: {
                currentPage,
                pageSize,
                totalBookings,
                totalPages: Math.ceil(totalBookings / pageSize),

                hasNextPage: currentPage * pageSize < totalBookings,
                hasPreviousPage: currentPage > 1,

                nextPage:
                    currentPage * pageSize < totalBookings
                        ? currentPage + 1
                        : null,

                previousPage:
                    currentPage > 1
                        ? currentPage - 1
                        : null
            },

            filters: {
                status: status || "all",
                search: searchValidation.value || "",
                vehicleType: vehicleValidation.value || "all",
                startDate: startDate || null,
                endDate: endDate || null,
                sort
            },

            bookings
        });

    } catch (error) {
        console.error("Get provider bookings error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve provider bookings."
        });
    }
};


// VIEW INDIVIDUAL BOOKING DETAILS

const getProviderBookingDetails = async (req, res) => {
    try {
        const provider = await Provider.findById(req.user.id)
            .select("_id");

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider account not found."
            });
        }

        const { id } = req.params;

        if (!isValidId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid booking ID."
            });
        }

        const booking = await Booking.findOne({
            _id: id,
            provider: provider._id
        })
            .populate(
                "service",
                "serviceName category description basePrice priceType"
            )
            .populate(
                "provider",
                "name businessName phone averageRating"
            );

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
        console.error("Get provider booking details error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve booking details."
        });
    }
};


// GET BOOKING STATISTICS

const getProviderBookingStatistics = async (req, res) => {
    try {
        const provider = await Provider.findById(req.user.id)
            .select("_id");

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider account not found."
            });
        }

        const statistics = await Booking.aggregate([
            {
                $match: {
                    provider: provider._id
                }
            },
            {
                $group: {
                    _id: "$status",
                    count: {
                        $sum: 1
                    }
                }
            }
        ]);

        const bookingStatistics = {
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

        statistics.forEach((item) => {
            if (
                Object.prototype.hasOwnProperty.call(
                    bookingStatistics,
                    item._id
                )
            ) {
                bookingStatistics[item._id] = item.count;
                bookingStatistics.totalBookings += item.count;
            }
        });

        return res.status(200).json({
            success: true,
            statistics: bookingStatistics
        });

    } catch (error) {
        console.error("Get provider booking statistics error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve booking statistics."
        });
    }
};


// ACCEPT A BOOKING

const acceptBooking = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid booking ID."
            });
        }

        const provider = await getEligibleProvider(req.user.id);

        if (!provider) {
            return res.status(403).json({
                success: false,
                message: "Your account is not allowed to accept bookings."
            });
        }

        const booking = await Booking.findOneAndUpdate(
            {
                _id: req.params.id,
                provider: provider._id,
                status: "pending"
            },
            {
                $set: {
                    status: "accepted",
                    providerResponseAt: new Date()
                }
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "Booking not found, already processed, or cancelled by the customer."
            });
        }

        // Check provider eligibility again
        const stillEligible = await getEligibleProvider(req.user.id);

        if (!stillEligible) {
            await Booking.updateOne(
                {
                    _id: booking._id,
                    provider: provider._id,
                    status: "accepted"
                },
                {
                    $set: {
                        status: "pending",
                        providerResponseAt: null
                    }
                }
            );

            return res.status(403).json({
                success: false,
                message: "Provider availability changed. Booking acceptance was cancelled."
            });
        }

        await sendCustomerNotification({
            customerPhone: booking.customerPhone,
            bookingId: booking._id,
            title: "Booking Accepted",
            message: "Your booking has been accepted by the service provider.",
            type: "booking_accepted"
        });

        return res.status(200).json({
            success: true,
            message: "Booking accepted successfully.",
            booking
        });

    } catch (error) {
        console.error("Accept booking error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to accept booking."
        });
    }
};


// REJECT A BOOKING

const rejectBooking = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid booking ID."
            });
        }

        const provider = await getEligibleProvider(req.user.id);

        if (!provider) {
            return res.status(403).json({
                success: false,
                message: "Your account is not allowed to reject bookings."
            });
        }

        const { reason } = req.body;

        if (
            reason !== undefined &&
            (
                typeof reason !== "string" ||
                reason.trim().length > 500
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Rejection reason must be text and cannot exceed 500 characters."
            });
        }

        const safeReason = reason ? reason.trim() : "";

        const booking = await Booking.findOneAndUpdate(
            {
                _id: req.params.id,
                provider: provider._id,
                status: "pending"
            },
            {
                $set: {
                    status: "rejected",
                    rejectionReason: safeReason,
                    providerResponseAt: new Date()
                }
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "Pending booking not found or already processed."
            });
        }

        await sendCustomerNotification({
            customerPhone: booking.customerPhone,
            bookingId: booking._id,
            title: "Booking Rejected",
            message: safeReason
                ? `Your booking was rejected. Reason: ${safeReason}`
                : "Your booking has been rejected by the service provider.",
            type: "booking_rejected"
        });

        return res.status(200).json({
            success: true,
            message: "Booking rejected successfully.",
            booking
        });

    } catch (error) {
        console.error("Reject booking error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to reject booking."
        });
    }
};


// START SERVICE

const startService = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid booking ID."
            });
        }

        const provider = await getEligibleProvider(req.user.id);

        if (!provider) {
            return res.status(403).json({
                success: false,
                message: "Your provider account is not eligible."
            });
        }

        const booking = await Booking.findOneAndUpdate(
            {
                _id: req.params.id,
                provider: provider._id,
                status: "accepted"
            },
            {
                $set: {
                    status: "in_progress",
                    serviceStartedAt: new Date()
                }
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "Accepted booking not found, already started, or cancelled."
            });
        }

        await sendCustomerNotification({
            customerPhone: booking.customerPhone,
            bookingId: booking._id,
            title: "Service Started",
            message: "The service provider has started working on your vehicle.",
            type: "service_started"
        });

        return res.status(200).json({
            success: true,
            message: "Service started successfully.",
            booking
        });

    } catch (error) {
        console.error("Start service error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to start service."
        });
    }
};


// SUBMIT FINAL SERVICE PRICE

const submitFinalPrice = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid booking ID."
            });
        }

        const provider = await getEligibleProvider(req.user.id);

        if (!provider) {
            return res.status(403).json({
                success: false,
                message: "Your provider account is not eligible."
            });
        }

        const { finalPrice } = req.body;

        if (
            typeof finalPrice !== "number" ||
            !Number.isFinite(finalPrice) ||
            finalPrice < 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid final price as a number (zero or greater)."
            });
        }

        const now = new Date();

        const booking = await Booking.findOneAndUpdate(
            {
                _id: req.params.id,
                provider: provider._id,
                status: "in_progress",
                finalPrice: null,
                priceSubmittedAt: null
            },
            {
                $set: {
                    status: "awaiting_price_confirmation",
                    finalPrice,
                    priceSubmittedAt: now,
                    serviceFinishedAt: now
                }
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "In-progress booking not found or final price already submitted."
            });
        }

        await sendCustomerNotification({
            customerPhone: booking.customerPhone,
            bookingId: booking._id,
            title: "Final Price Submitted",
            message: `The service provider submitted a final price of Rs. ${finalPrice}. Please review and confirm the price.`,
            type: "price_submitted"
        });

        return res.status(200).json({
            success: true,
            message: "Final price submitted. Waiting for customer confirmation.",
            booking
        });

    } catch (error) {
        console.error("Submit final price error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to submit final service price."
        });
    }
};


module.exports = {
    getProviderBookings,
    getProviderBookingDetails,
    getProviderBookingStatistics,
    acceptBooking,
    rejectBooking,
    startService,
    submitFinalPrice
};
