const mongoose = require("mongoose");
const Booking = require("../models/Booking");

// ========================================
// HELPERS
// ========================================

const escapeRegex = (value) => {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

const getGuestBookingQuery = () => ({
    guestAccessTokenHash: {
        $exists: true,
        $nin: [null, ""]
    }
});

const formatGuestBooking = (booking) => {
    const provider = booking.provider || {};
    const service = booking.service || {};

    return {
        _id: booking._id,
        bookingNumber: booking.bookingNumber,

        customerName: booking.customerName,
        customerPhone: booking.customerPhone,

        provider: provider,
        providerName:
            provider.businessName ||
            provider.garageName ||
            provider.name ||
            "-",

        service: service,
        serviceName:
            service.serviceName ||
            service.name ||
            service.title ||
            "-",

        vehicleType: booking.vehicleType,
        vehicleNumber: booking.vehicleNumber || "",

        issueDescription: booking.issueDescription,

        locationAddress: booking.locationAddress || "",
        customerLocation: booking.customerLocation,

        status: booking.status,

        assignedEmployee: booking.assignedEmployee,

        finalPrice: booking.finalPrice,
        billing: booking.billing,

        providerResponseAt: booking.providerResponseAt,
        completedAt: booking.completedAt,
        cancelledAt: booking.cancelledAt,

        createdAt: booking.createdAt,
        updatedAt: booking.updatedAt
    };
};

// ========================================
// GET ALL GUEST BOOKINGS
// GET /api/admin/guest-bookings
// ========================================

exports.getAllGuestBookings = async (req, res) => {
    try {
        const {
            search = "",
            status = "",
            page = 1,
            limit = 10
        } = req.query;

        const currentPage = Math.max(
            1,
            parseInt(page, 10) || 1
        );

        const perPage = Math.min(
            100,
            Math.max(1, parseInt(limit, 10) || 10)
        );

        // Only guest bookings
        const query = getGuestBookingQuery();

        // Search
        if (search.trim()) {
            const searchRegex = new RegExp(
                escapeRegex(search.trim()),
                "i"
            );

            query.$or = [
                { customerName: searchRegex },
                { customerPhone: searchRegex },
                { bookingNumber: searchRegex },
                { vehicleNumber: searchRegex },
                { locationAddress: searchRegex }
            ];
        }

        // Status filter
        const allowedStatuses = [
            "pending",
            "accepted",
            "rejected",
            "in_progress",
            "awaiting_price_confirmation",
            "price_disputed",
            "completed",
            "cancelled"
        ];

        if (
            status &&
            allowedStatuses.includes(status)
        ) {
            query.status = status;
        }

        // Total guest count is independent of search/filter
        const totalGuestBookings = await Booking.countDocuments(
            getGuestBookingQuery()
        );

        const filteredCount = await Booking.countDocuments(query);

        const bookings = await Booking.find(query)
            .populate({
                path: "provider",
                select: "businessName garageName name"
            })
            .populate({
                path: "service",
                select: "serviceName name title"
            })
            .sort({ createdAt: -1 })
            .skip((currentPage - 1) * perPage)
            .limit(perPage)
            .lean();

        const formattedBookings = bookings.map(
            formatGuestBooking
        );

        return res.status(200).json({
            success: true,
            message: "Guest bookings retrieved successfully.",

            totalGuestBookings,
            filteredCount,

            currentPage,
            totalPages: Math.ceil(filteredCount / perPage),

            bookings: formattedBookings
        });

    } catch (error) {
        console.error(
            "Get guest bookings error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve guest bookings."
        });
    }
};

// ========================================
// GET GUEST BOOKING DETAILS
// GET /api/admin/guest-bookings/:id
// ========================================

exports.getGuestBookingDetails = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid booking ID."
            });
        }

        const booking = await Booking.findOne({
            _id: id,
            ...getGuestBookingQuery()
        })
            .populate({
                path: "provider",
                select: "businessName garageName name phone"
            })
            .populate({
                path: "service",
                select: "serviceName name title"
            })
            .lean();

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "Guest booking not found."
            });
        }

        return res.status(200).json({
            success: true,
            booking: formatGuestBooking(booking)
        });

    } catch (error) {
        console.error(
            "Get guest booking details error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve guest booking details."
        });
    }
};