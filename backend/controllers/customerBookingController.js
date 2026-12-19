
const crypto = require("crypto");
const mongoose = require("mongoose");

const Provider = require("../models/Provider");
const Service = require("../models/Service");
const Booking = require("../models/Booking");
const WalletTransaction = require("../models/WalletTransaction");
const SystemSetting = require("../models/SystemSetting");

const {
    notifyProvider,
    notifyCustomer
} = require("../services/notificationService");


// GENERATE UNIQUE BOOKING NUMBER

const generateBookingNumber = () => {
    const date = new Date();

    const datePart = [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0")
    ].join("");

    const randomPart = crypto.randomBytes(4)
        .toString("hex")
        .toUpperCase();

    return `NG-${datePart}-${randomPart}`;
};


// SAFE NOTIFICATION

const safeNotify = async (notificationFunction, payload, context) => {
    try {
        await notificationFunction(payload);
    } catch (error) {
        console.error(`${context} notification error:`, error);
    }
};


// VALIDATE COORDINATES

const isValidCoordinateInput = (value) => {
    return (
        (typeof value === "string" || typeof value === "number") &&
        String(value).trim() !== "" &&
        Number.isFinite(Number(value))
    );
};


// CREATE BOOKING (PUBLIC GUEST BOOKING)

const createBooking = async (req, res) => {
    try {
        const {
            providerId,
            serviceId,
            customerName,
            customerPhone,
            vehicleType,
            vehicleNumber,
            issueDescription,
            longitude,
            latitude,
            locationAddress
        } = req.body;

        // Validate idempotency key

        const idempotencyKey = req.headers["idempotency-key"];

        if (
            idempotencyKey !== undefined &&
            (
                typeof idempotencyKey !== "string" ||
                idempotencyKey.length < 8 ||
                idempotencyKey.length > 128 ||
                !/^[a-zA-Z0-9_-]+$/.test(idempotencyKey)
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid idempotency key."
            });
        }

        // Required fields

        if (
            typeof providerId !== "string" ||
            !providerId.trim() ||
            typeof customerName !== "string" ||
            typeof customerPhone !== "string" ||
            typeof vehicleType !== "string" ||
            typeof issueDescription !== "string" ||
            !customerName.trim() ||
            !customerPhone.trim() ||
            !vehicleType.trim() ||
            !issueDescription.trim() ||
            longitude === undefined ||
            latitude === undefined
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide all required booking details."
            });
        }

        // Optional field validation

        if (
            (vehicleNumber !== undefined &&
                vehicleNumber !== null &&
                typeof vehicleNumber !== "string") ||
            (locationAddress !== undefined &&
                locationAddress !== null &&
                typeof locationAddress !== "string") ||
            (serviceId !== undefined &&
                serviceId !== null &&
                typeof serviceId !== "string")
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid booking details."
            });
        }

        const normalizedName = customerName.trim();
        const normalizedPhone = customerPhone.trim();
        const normalizedVehicleType = vehicleType.trim();
        const normalizedIssue = issueDescription.trim();

        const normalizedVehicleNumber =
            vehicleNumber?.trim() || "";

        const normalizedAddress =
            locationAddress?.trim() || "";

        // Length validation

        if (
            normalizedName.length > 100 ||
            normalizedPhone.length > 20 ||
            normalizedVehicleType.length > 100 ||
            normalizedVehicleNumber.length > 30 ||
            normalizedAddress.length > 250 ||
            normalizedIssue.length > 1000
        ) {
            return res.status(400).json({
                success: false,
                message: "One or more booking fields exceed the allowed length."
            });
        }

        // Phone validation

        if (!/^[0-9+\-\s()]{7,20}$/.test(normalizedPhone)) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid phone number."
            });
        }

        // Coordinate validation

        if (
            !isValidCoordinateInput(longitude) ||
            !isValidCoordinateInput(latitude)
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid customer location coordinates are required."
            });
        }

        const lng = Number(longitude);
        const lat = Number(latitude);

        if (
            lng < -180 ||
            lng > 180 ||
            lat < -90 ||
            lat > 90
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid location coordinates."
            });
        }

        // Provider ID validation

        if (!mongoose.isValidObjectId(providerId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid provider ID."
            });
        }

        // Get global wallet settings

        const settings = await SystemSetting.findOne({
            settingKey: "global"
        }).select("minimumWalletBalance").lean();

        if (!settings) {
            return res.status(500).json({
                success: false,
                message: "Wallet settings have not been initialized."
            });
        }

        const minimumWalletBalance =
            Number(settings.minimumWalletBalance);

        // Provider eligibility + wallet eligibility

        const provider = await Provider.findOne({
            _id: providerId,
            isPhoneVerified: true,
            verificationStatus: "approved",
            documentStatus: "approved",
            isVerified: true,
            isActive: true,
            adminAccessStatus: "allowed",
            isBlocked: false,

            // OPTION B:
            // Provider must have the minimum wallet balance.

            walletBalance: {
                $gte: minimumWalletBalance
            }
        }).select("_id businessName vehicleTypes");

        if (!provider) {
            return res.status(400).json({
                success: false,
                message: "This provider is currently unavailable or does not meet the minimum wallet balance requirement."
            });
        }

        // Check supported vehicle

        const supportedVehicle = (provider.vehicleTypes || []).some(
            type =>
                typeof type === "string" &&
                type.toLowerCase() === normalizedVehicleType.toLowerCase()
        );

        if (!supportedVehicle) {
            return res.status(400).json({
                success: false,
                message: "This provider does not support the selected vehicle type."
            });
        }

        // Optional service selection

        let selectedService = null;

        if (serviceId) {
            if (!mongoose.isValidObjectId(serviceId)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid service ID."
                });
            }

            selectedService = await Service.findOne({
                _id: serviceId,
                provider: provider._id,
                isAvailable: true
            });

            if (!selectedService) {
                return res.status(400).json({
                    success: false,
                    message: "Selected service is unavailable."
                });
            }
        }

        // Create booking

        const booking = await Booking.create({
            ...(idempotencyKey ? { idempotencyKey } : {}),

            bookingNumber: generateBookingNumber(),
            provider: provider._id,
            service: selectedService ? selectedService._id : null,

            customerName: normalizedName,
            customerPhone: normalizedPhone,

            vehicleType: normalizedVehicleType,
            vehicleNumber: normalizedVehicleNumber,
            issueDescription: normalizedIssue,

            customerLocation: {
                type: "Point",
                coordinates: [lng, lat]
            },

            locationAddress: normalizedAddress
        });

        // Notify provider

        await safeNotify(
            notifyProvider,
            {
                providerId: provider._id,
                bookingId: booking._id,
                title: "New Booking Request",
                message: `You have received a new booking request (${booking.bookingNumber}) from ${booking.customerName}.`,
                type: "booking_created"
            },
            "New booking"
        );

        return res.status(201).json({
            success: true,
            message: "Your booking request has been submitted successfully.",

            booking: {
                bookingNumber: booking.bookingNumber,
                customerName: booking.customerName,
                provider: provider.businessName,
                status: booking.status,
                createdAt: booking.createdAt
            }
        });

    } catch (error) {
        console.error("Create booking error:", error);

        // Handle duplicate idempotency key

        if (
            error.code === 11000 &&
            error.keyPattern &&
            error.keyPattern.idempotencyKey
        ) {
            try {
                const idempotencyKey =
                    req.headers["idempotency-key"];

                const existingBooking = await Booking.findOne({
                    idempotencyKey,
                    customerPhone:
                        typeof req.body.customerPhone === "string"
                            ? req.body.customerPhone.trim()
                            : ""
                }).populate("provider", "businessName");

                if (existingBooking) {
                    return res.status(200).json({
                        success: true,
                        message: "This booking request has already been submitted.",
                        duplicate: true,

                        booking: {
                            bookingNumber: existingBooking.bookingNumber,
                            customerName: existingBooking.customerName,
                            provider:
                                existingBooking.provider?.businessName || "",
                            status: existingBooking.status,
                            createdAt: existingBooking.createdAt
                        }
                    });
                }

                return res.status(409).json({
                    success: false,
                    message: "This idempotency key has already been used."
                });

            } catch (lookupError) {
                console.error(
                    "Duplicate booking lookup error:",
                    lookupError
                );

                return res.status(500).json({
                    success: false,
                    message: "Unable to verify the previous booking request."
                });
            }
        }

        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: "Invalid booking information."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to create booking."
        });
    }
};


// CHECK BOOKING STATUS (PROTECTED)

const checkBookingStatus = async (req, res) => {
    try {
        const rawBookingNumber = req.query.bookingNumber;

        if (
            typeof rawBookingNumber !== "string" ||
            !rawBookingNumber.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Booking number is required."
            });
        }

        const bookingNumber =
            rawBookingNumber.trim().toUpperCase();

        const customerPhone = req.customer.phone;

        const booking = await Booking.findOne({
            bookingNumber,
            customerPhone
        })
            .populate(
                "provider",
                "businessName businessAddress phone averageRating"
            )
            .populate(
                "service",
                "serviceName category basePrice priceType"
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
        console.error("Booking status error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve booking status."
        });
    }
};


// CONFIRM FINAL SERVICE PRICE
// PROCESS PROVIDER COMMISSION

const confirmBookingPrice = async (req, res) => {
    let session;

    try {
        const rawBookingNumber = req.body.bookingNumber;

        if (
            typeof rawBookingNumber !== "string" ||
            !rawBookingNumber.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Booking number is required."
            });
        }

        const bookingNumber =
            rawBookingNumber.trim().toUpperCase();

        const customerPhone = req.customer.phone;

        session = await mongoose.startSession();

        let completedBooking = null;
        let commissionAmount = 0;
        let commissionRate = 0;
        let minimumWalletBalance = 0;
        let walletBalanceAfter = 0;

        await session.withTransaction(async () => {

            // 1. Find customer's booking

            const booking = await Booking.findOne({
                bookingNumber,
                customerPhone,
                status: "awaiting_price_confirmation",
                finalPrice: { $ne: null },
                priceSubmittedAt: { $ne: null }
            }).session(session);

            if (!booking) {
                throw new Error("BOOKING_NOT_AVAILABLE");
            }

            // 2. Get provider wallet

            const provider = await Provider.findById(
                booking.provider
            )
                .select("+walletBalance +totalCommissionPaid")
                .session(session);

            if (!provider) {
                throw new Error("PROVIDER_NOT_FOUND");
            }

            // 3. Get global wallet settings

            const settings = await SystemSetting.findOne({
                settingKey: "global"
            }).session(session);

            if (!settings) {
                throw new Error("WALLET_SETTINGS_NOT_FOUND");
            }

            commissionRate = settings.commissionRate;
            minimumWalletBalance = settings.minimumWalletBalance;

            // 4. Calculate commission

            const calculatedCommission =
                (booking.finalPrice * commissionRate) / 100;

            commissionAmount = Math.round(
                (calculatedCommission + Number.EPSILON) * 100
            ) / 100;

            // 5. Calculate wallet balance

            const balanceBefore = Number(
                provider.walletBalance || 0
            );

            walletBalanceAfter = Math.round(
                (balanceBefore - commissionAmount + Number.EPSILON) * 100
            ) / 100;

            const now = new Date();

            // 6. Complete booking atomically

            const updatedBooking = await Booking.findOneAndUpdate(
                {
                    _id: booking._id,
                    customerPhone,
                    status: "awaiting_price_confirmation"
                },
                {
                    $set: {
                        status: "completed",
                        priceConfirmedAt: now,
                        completedAt: now
                    }
                },
                {
                    new: true,
                    runValidators: true,
                    session
                }
            );

            if (!updatedBooking) {
                throw new Error("BOOKING_ALREADY_PROCESSED");
            }

            // 7. Update provider wallet
            // OPTION B:
            // Do not automatically change provider.isActive.
            // Manual online/offline status remains unchanged.

            const updatedProvider = await Provider.findByIdAndUpdate(
                provider._id,
                {
                    $inc: {
                        walletBalance: -commissionAmount,
                        totalCommissionPaid: commissionAmount
                    }
                },
                {
                    new: true,
                    runValidators: true,
                    session
                }
            );

            if (!updatedProvider) {
                throw new Error("PROVIDER_UPDATE_FAILED");
            }

            // 8. Create wallet ledger transaction

            if (commissionAmount > 0) {
                await WalletTransaction.create(
                    [{
                        provider: provider._id,
                        booking: booking._id,
                        type: "commission",
                        direction: "debit",
                        amount: commissionAmount,
                        balanceBefore,
                        balanceAfter: walletBalanceAfter,

                        idempotencyKey:
                            `commission:${booking._id}`,

                        description:
                            `Service commission (${commissionRate}%) for booking ${booking.bookingNumber}`
                    }],
                    { session }
                );
            }

            completedBooking = updatedBooking;
        });

        // 9. Notifications after successful transaction

        await safeNotify(
            notifyCustomer,
            {
                customerPhone: completedBooking.customerPhone,
                bookingId: completedBooking._id,
                title: "Booking Completed",
                message: `Your booking ${completedBooking.bookingNumber} has been completed. Thank you for confirming the service price.`,
                type: "price_confirmed"
            },
            "Customer price confirmation"
        );

        await safeNotify(
            notifyProvider,
            {
                providerId: completedBooking.provider,
                bookingId: completedBooking._id,
                title: "Service Price Confirmed",
                message: `The customer has confirmed the final price for booking ${completedBooking.bookingNumber}. Your booking is now completed.`,
                type: "price_confirmed"
            },
            "Provider price confirmation"
        );

        // 10. Return result

        return res.status(200).json({
            success: true,
            message: "Price confirmed and booking completed successfully.",

            booking: {
                bookingNumber: completedBooking.bookingNumber,
                finalPrice: completedBooking.finalPrice,
                status: completedBooking.status,
                priceConfirmedAt: completedBooking.priceConfirmedAt,
                completedAt: completedBooking.completedAt
            },

            commission: {
                rate: commissionRate,
                amount: commissionAmount
            },

            wallet: {
                balance: walletBalanceAfter,
                minimumBalance: minimumWalletBalance,

                // Wallet eligibility is separate from manual availability.

                canAcceptNewBookings:
                    walletBalanceAfter >= minimumWalletBalance
            }
        });

    } catch (error) {
        console.error(
            "Booking confirmation and commission error:",
            error
        );

        if (
            error.message === "BOOKING_NOT_AVAILABLE" ||
            error.message === "BOOKING_ALREADY_PROCESSED"
        ) {
            return res.status(400).json({
                success: false,
                message: "Booking not found or price has already been processed."
            });
        }

        if (error.message === "PROVIDER_NOT_FOUND") {
            return res.status(404).json({
                success: false,
                message: "Provider account not found."
            });
        }

        if (error.message === "WALLET_SETTINGS_NOT_FOUND") {
            return res.status(500).json({
                success: false,
                message: "Wallet settings have not been initialized. Please contact the administrator."
            });
        }

        if (error.message === "PROVIDER_UPDATE_FAILED") {
            return res.status(500).json({
                success: false,
                message: "Unable to update provider wallet."
            });
        }

        if (
            error.code === 11000 &&
            error.keyPattern &&
            error.keyPattern.idempotencyKey
        ) {
            return res.status(409).json({
                success: false,
                message: "A commission transaction already exists for this booking."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to confirm booking and process commission."
        });

    } finally {
        if (session) {
            await session.endSession();
        }
    }
};


// DISPUTE FINAL SERVICE PRICE (PROTECTED)

const disputeBookingPrice = async (req, res) => {
    try {
        const rawBookingNumber = req.body.bookingNumber;
        const reason = req.body.reason;

        const customerPhone = req.customer.phone;

        if (
            typeof rawBookingNumber !== "string" ||
            !rawBookingNumber.trim() ||
            typeof reason !== "string" ||
            !reason.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Booking number and dispute reason are required."
            });
        }

        if (
            rawBookingNumber.trim().length > 50 ||
            reason.trim().length > 500
        ) {
            return res.status(400).json({
                success: false,
                message: "Booking number or dispute reason exceeds the allowed length."
            });
        }

        const bookingNumber =
            rawBookingNumber.trim().toUpperCase();

        const now = new Date();

        const booking = await Booking.findOneAndUpdate(
            {
                bookingNumber,
                customerPhone,
                status: "awaiting_price_confirmation",
                finalPrice: { $ne: null },
                priceSubmittedAt: { $ne: null }
            },
            {
                $set: {
                    status: "price_disputed",
                    priceDisputedAt: now,
                    priceDisputeReason: reason.trim()
                }
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!booking) {
            return res.status(400).json({
                success: false,
                message: "Booking not found, price not submitted, or booking is no longer awaiting confirmation."
            });
        }

        await safeNotify(
            notifyProvider,
            {
                providerId: booking.provider,
                bookingId: booking._id,
                title: "Customer Disputed Service Price",
                message: `The customer has disputed the final price for booking ${booking.bookingNumber}. Reason: ${booking.priceDisputeReason}`,
                type: "price_disputed"
            },
            "Price dispute"
        );

        return res.status(200).json({
            success: true,
            message: "Your price dispute has been submitted successfully.",

            booking: {
                bookingNumber: booking.bookingNumber,
                finalPrice: booking.finalPrice,
                status: booking.status,
                priceDisputedAt: booking.priceDisputedAt,
                priceDisputeReason: booking.priceDisputeReason
            }
        });

    } catch (error) {
        console.error("Dispute booking price error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to submit price dispute."
        });
    }
};


// GET AUTHENTICATED CUSTOMER BOOKING HISTORY

const getMyBookings = async (req, res) => {
    try {
        const customerPhone = req.customer.phone;

        const bookings = await Booking.find({
            customerPhone
        })
            .populate(
                "provider",
                "businessName businessAddress phone averageRating"
            )
            .populate(
                "service",
                "serviceName category basePrice priceType"
            )
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: bookings.length,
            bookings
        });

    } catch (error) {
        console.error("Customer booking history error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve booking history."
        });
    }
};


// CANCEL BOOKING (PROTECTED)

const cancelBooking = async (req, res) => {
    try {
        const { bookingNumber, reason } = req.body;

        const customerPhone = req.customer.phone;

        if (
            typeof bookingNumber !== "string" ||
            typeof reason !== "string" ||
            !bookingNumber.trim() ||
            !reason.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid booking number and cancellation reason are required."
            });
        }

        if (
            bookingNumber.trim().length > 50 ||
            reason.trim().length > 500
        ) {
            return res.status(400).json({
                success: false,
                message: "Booking number or cancellation reason exceeds the allowed length."
            });
        }

        const normalizedBookingNumber =
            bookingNumber.trim().toUpperCase();

        // Cancel only pending or accepted bookings

        const booking = await Booking.findOneAndUpdate(
            {
                bookingNumber: normalizedBookingNumber,
                customerPhone,
                status: {
                    $in: ["pending", "accepted"]
                }
            },
            {
                $set: {
                    status: "cancelled",
                    cancellationReason: reason.trim(),
                    cancelledAt: new Date()
                }
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!booking) {
            const existingBooking = await Booking.findOne({
                bookingNumber: normalizedBookingNumber,
                customerPhone
            });

            if (!existingBooking) {
                return res.status(404).json({
                    success: false,
                    message: "Booking not found."
                });
            }

            return res.status(409).json({
                success: false,
                message: `Booking cannot be cancelled because its current status is ${existingBooking.status}.`
            });
        }

        await safeNotify(
            notifyProvider,
            {
                providerId: booking.provider,
                bookingId: booking._id,
                title: "Booking Cancelled",
                message: `Customer cancelled booking ${booking.bookingNumber}. Reason: ${reason.trim()}`,
                type: "booking_cancelled"
            },
            "Booking cancellation"
        );

        return res.status(200).json({
            success: true,
            message: "Booking cancelled successfully.",

            booking: {
                bookingNumber: booking.bookingNumber,
                status: booking.status,
                cancellationReason: booking.cancellationReason,
                cancelledAt: booking.cancelledAt
            }
        });

    } catch (error) {
        console.error("Cancel booking error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error while cancelling booking."
        });
    }
};


// EXPORT CONTROLLERS

module.exports = {
    createBooking,
    checkBookingStatus,
    confirmBookingPrice,
    disputeBookingPrice,
    getMyBookings,
    cancelBooking
};
