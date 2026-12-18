
const Booking = require("../models/Booking");
const Provider = require("../models/Provider");

const {
    notifyCustomer
} = require("../services/notificationService");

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
    });
};

// View bookings received by logged-in provider


const getProviderBookings = async (req, res) => {
    try {
        const provider = await Provider.findById(req.user.id);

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
            page = 1,
            limit = 10,
            sort = "newest"
        } = req.query;

        const filter = {
            provider: provider._id
        };

        // Status filter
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

        if (status) {
            if (!validStatuses.includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid booking status."
                });
            }

            filter.status = status;
        }

        // Search booking number, customer name or phone
        if (search && search.trim()) {
            const searchTerm = search.trim();

            const escapedSearch = searchTerm.replace(
                /[.*+?^${}()|[\]\\]/g,
                "\\$&"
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

        // Vehicle type filter
        if (vehicleType && vehicleType.trim()) {
            filter.vehicleType = {
                $regex: vehicleType.trim().replace(
                    /[.*+?^${}()|[\]\\]/g,
                    "\\$&"
                ),
                $options: "i"
            };
        }

        // Date filter
        if (startDate || endDate) {
            const dateFilter = {};

            if (startDate) {
                const start = new Date(startDate);

                if (Number.isNaN(start.getTime())) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid start date."
                    });
                }

                start.setHours(0, 0, 0, 0);
                dateFilter.$gte = start;
            }

            if (endDate) {
                const end = new Date(endDate);

                if (Number.isNaN(end.getTime())) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid end date."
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

        // Pagination validation
        const currentPage = Number(page);
        const pageSize = Number(limit);

        if (
            !Number.isInteger(currentPage) ||
            currentPage < 1 ||
            !Number.isInteger(pageSize) ||
            pageSize < 1 ||
            pageSize > 100
        ) {
            return res.status(400).json({
                success: false,
                message: "Page must be positive and limit must be between 1 and 100."
            });
        }

        // Sorting
        if (!["newest", "oldest"].includes(sort)) {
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
                createdAt: sort === "newest" ? -1 : 1
            })
            .skip((currentPage - 1) * pageSize)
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
                search: search || "",
                vehicleType: vehicleType || "all",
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


// View individual booking details
const getProviderBookingDetails = async (req, res) => {
    try {
        const provider = await Provider.findById(req.user.id);

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider account not found."
            });
        }

        const { id } = req.params;

        if (!id || !id.match(/^[0-9a-fA-F]{24}$/)) {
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
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// Get booking statistics for logged-in provider
const getProviderBookingStatistics = async (req, res) => {
    try {
        const provider = await Provider.findById(req.user.id);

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
                    count: { $sum: 1 }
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
            bookingStatistics[item._id] = item.count;
            bookingStatistics.totalBookings += item.count;
        });

        return res.status(200).json({
            success: true,
            statistics: bookingStatistics
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};




// Accept a booking
const acceptBooking = async (req, res) => {
    try {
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

        await notifyCustomer({
            customerPhone: booking.customerPhone,
            bookingId: booking._id,
            title: "Booking Accepted",
            message: "Your booking has been accepted by the service provider.",
            type: "booking_accepted"
        });

        res.status(200).json({
            success: true,
            message: "Booking accepted successfully.",
            booking
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// Reject a booking
const rejectBooking = async (req, res) => {
    try {
        const provider = await getEligibleProvider(req.user.id);

        if (!provider) {
            return res.status(403).json({
                success: false,
                message: "Your account is not allowed to reject bookings."
            });
        }

        const reason = req.body.reason
            ? String(req.body.reason).trim()
            : "";

        if (reason.length > 500) {
            return res.status(400).json({
                success: false,
                message: "Rejection reason cannot exceed 500 characters."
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
                    status: "rejected",
                    rejectionReason: reason,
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

        await notifyCustomer({
            customerPhone: booking.customerPhone,
            bookingId: booking._id,
            title: "Booking Rejected",
            message: reason
                ? `Your booking was rejected. Reason: ${reason}`
                : "Your booking has been rejected by the service provider.",
            type: "booking_rejected"
        });

        res.status(200).json({
            success: true,
            message: "Booking rejected successfully.",
            booking
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// Start service
const startService = async (req, res) => {
    try {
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

        await notifyCustomer({
            customerPhone: booking.customerPhone,
            bookingId: booking._id,
            title: "Service Started",
            message: "The service provider has started working on your vehicle.",
            type: "service_started"
        });

        res.status(200).json({
            success: true,
            message: "Service started successfully.",
            booking
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// Submit final service price
const submitFinalPrice = async (req, res) => {
    try {
        const provider = await getEligibleProvider(req.user.id);

        if (!provider) {
            return res.status(403).json({
                success: false,
                message: "Your provider account is not eligible."
            });
        }

        const finalPrice = Number(req.body.finalPrice);

        if (
            req.body.finalPrice === undefined ||
            req.body.finalPrice === null ||
            req.body.finalPrice === "" ||
            !Number.isFinite(finalPrice) ||
            finalPrice < 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid final price (zero or greater)."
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

        await notifyCustomer({
            customerPhone: booking.customerPhone,
            bookingId: booking._id,
            title: "Final Price Submitted",
            message: `The service provider submitted a final price of Rs. ${finalPrice}. Please review and confirm the price.`,
            type: "price_submitted"
        });

        res.status(200).json({
            success: true,
            message: "Final price submitted. Waiting for customer confirmation.",
            booking
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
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
