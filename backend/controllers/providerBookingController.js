
const Booking = require("../models/Booking");
const Provider = require("../models/Provider");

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
        const provider = await getEligibleProvider(req.user.id);

        if (!provider) {
            return res.status(403).json({
                success: false,
                message: "Your provider account is not eligible to receive bookings."
            });
        }

        const bookings = await Booking.find({
            provider: provider._id
        })
            .populate("service", "serviceName category basePrice priceType")
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: bookings.length,
            bookings
        });

    } catch (error) {
        res.status(500).json({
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

        // Atomic update prevents accepting the same request twice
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
                message: "Pending booking not found or already processed."
            });
        }

        // Recheck provider access after the booking update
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

module.exports = {
    getProviderBookings,
    acceptBooking,
    rejectBooking
};
