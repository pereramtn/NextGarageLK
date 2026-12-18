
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
    acceptBooking,
    rejectBooking,
    startService,
    submitFinalPrice
};
