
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


// Generate unique booking number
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

        // Read optional idempotency key from request header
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

        if (
            !providerId ||
            !customerName ||
            !customerPhone ||
            !vehicleType ||
            !issueDescription ||
            longitude === undefined ||
            latitude === undefined
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide all required booking details."
            });
        }

        if (
    typeof customerName !== "string" ||
    typeof customerPhone !== "string" ||
    typeof vehicleType !== "string" ||
    typeof issueDescription !== "string" ||
    (vehicleNumber !== undefined && vehicleNumber !== null &&
        typeof vehicleNumber !== "string") ||
    (locationAddress !== undefined && locationAddress !== null &&
        typeof locationAddress !== "string")
) {
    return res.status(400).json({
        success: false,
        message: "Invalid booking details."
    });
}

        if (
            !customerName.trim() ||
            !customerPhone.trim() ||
            !vehicleType.trim() ||
            !issueDescription.trim() ||
            customerName.trim().length > 100 ||
            customerPhone.trim().length > 20 ||
            vehicleNumber?.trim().length > 30 ||
locationAddress?.trim().length > 250 ||
            issueDescription.trim().length > 1000
        ) {
            return res.status(400).json({
                success: false,
                message: "Please check the customer name, phone and issue description."
            });
        }

        const lng = Number(longitude);
        const lat = Number(latitude);

        if (
            !Number.isFinite(lng) ||
            !Number.isFinite(lat) ||
            lng < -180 || lng > 180 ||
            lat < -90 || lat > 90
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid customer location coordinates are required."
            });
        }

        if (!/^[0-9+\-\s()]{7,20}$/.test(customerPhone.trim())) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid phone number."
            });
        }

        if (!/^[a-fA-F0-9]{24}$/.test(providerId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid provider ID."
            });
        }

        // Check provider eligibility
        const provider = await Provider.findOne({
            _id: providerId,
            isPhoneVerified: true,
            verificationStatus: "approved",
            documentStatus: "approved",
            isVerified: true,
            isActive: true,
            adminAccessStatus: "allowed",
            isBlocked: false
        });

        if (!provider) {
            return res.status(400).json({
                success: false,
                message: "This provider is currently unavailable."
            });
        }

        // Check supported vehicle
        const supportedVehicle = (provider.vehicleTypes || []).some(
            type =>
                type.toLowerCase() === vehicleType.trim().toLowerCase()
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
            if (!/^[a-fA-F0-9]{24}$/.test(serviceId)) {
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

        const booking = await Booking.create({
    ...(idempotencyKey ? { idempotencyKey } : {}),
    bookingNumber: generateBookingNumber(),
            provider: provider._id,
            service: selectedService ? selectedService._id : null,
            customerName: customerName.trim(),
            customerPhone: customerPhone.trim(),
            vehicleType: vehicleType.trim(),
            vehicleNumber: vehicleNumber?.trim() || "",
            issueDescription: issueDescription.trim(),
            customerLocation: {
                type: "Point",
                coordinates: [lng, lat]
            },
            locationAddress: locationAddress?.trim() || ""
        });

        // Notify provider
        await notifyProvider({
            providerId: provider._id,
            bookingId: booking._id,
            title: "New Booking Request",
            message: `You have received a new booking request (${booking.bookingNumber}) from ${booking.customerName}.`,
            type: "booking_created"
        });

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

    // Handle repeated booking requests
    if (
        error.code === 11000 &&
        error.keyPattern &&
        error.keyPattern.idempotencyKey
    ) {
        const idempotencyKey = req.headers["idempotency-key"];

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
                    provider: existingBooking.provider?.businessName || "",
                    status: existingBooking.status,
                    createdAt: existingBooking.createdAt
                }
            });
        }

        return res.status(409).json({
            success: false,
            message: "This idempotency key has already been used."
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
        const bookingNumber = String(
            req.query.bookingNumber || ""
        ).trim().toUpperCase();

        // Phone number comes only from verified JWT
        const customerPhone = req.customer.phone;

        if (!bookingNumber) {
            return res.status(400).json({
                success: false,
                message: "Booking number is required."
            });
        }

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


// CONFIRM FINAL SERVICE PRICE (PROTECTED)
// WALLET COMMISSION TRANSACTION

const confirmBookingPrice = async (req, res) => {
    let session;

    try {
        // Only accept booking number from request body
        const bookingNumber = String(
            req.body.bookingNumber || ""
        ).trim().toUpperCase();

        // Authenticated phone number from customer JWT
        const customerPhone = req.customer.phone;

        if (!bookingNumber) {
            return res.status(400).json({
                success: false,
                message: "Booking number is required."
            });
        }

        session = await mongoose.startSession();

        let completedBooking = null;
        let commissionAmount = 0;
        let commissionRate = 0;
        let minimumWalletBalance = 0;
        let walletBalanceAfter = 0;
        let providerIsActive = false;

        await session.withTransaction(async () => {

            // 1. Find booking belonging to authenticated customer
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

            // 2. Find provider
            const provider = await Provider.findById(
                booking.provider
            ).session(session);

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

            // 6. Complete booking only if still awaiting confirmation
            const updatedBooking = await Booking.findOneAndUpdate(
                {
                    _id: booking._id,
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
            const updatedProvider = await Provider.findByIdAndUpdate(
                provider._id,
                {
                    $inc: {
                        walletBalance: -commissionAmount,
                        totalCommissionPaid: commissionAmount
                    },
                    $set: {
                        isActive:
                            walletBalanceAfter < minimumWalletBalance
                                ? false
                                : provider.isActive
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

            providerIsActive = updatedProvider.isActive;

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
                        idempotencyKey: `commission:${booking._id}`,
                        description:
                            `Service commission (${commissionRate}%) for booking ${booking.bookingNumber}`
                    }],
                    { session }
                );
            }

            completedBooking = updatedBooking;
        });

        // 9. Notifications after successful transaction
        await notifyCustomer({
            customerPhone: completedBooking.customerPhone,
            bookingId: completedBooking._id,
            title: "Booking Completed",
            message: `Your booking ${completedBooking.bookingNumber} has been completed. Thank you for confirming the service price.`,
            type: "price_confirmed"
        });

        await notifyProvider({
            providerId: completedBooking.provider,
            bookingId: completedBooking._id,
            title: "Service Price Confirmed",
            message: `The customer has confirmed the final price for booking ${completedBooking.bookingNumber}. Your booking is now completed.`,
            type: "price_confirmed"
        });

        // 10. Return successful result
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
                providerActive: providerIsActive
            }
        });

    } catch (error) {
        console.error("Booking confirmation and commission error:", error);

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
        const bookingNumber = String(
            req.body.bookingNumber || ""
        ).trim().toUpperCase();

        const reason = req.body.reason;

        // Authenticated phone number from customer JWT
        const customerPhone = req.customer.phone;

        if (
            !bookingNumber ||
            typeof reason !== "string" ||
            !reason.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Booking number and dispute reason are required."
            });
        }

        if (reason.trim().length > 500) {
            return res.status(400).json({
                success: false,
                message: "Dispute reason cannot exceed 500 characters."
            });
        }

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

        // Notify provider
        await notifyProvider({
            providerId: booking.provider,
            bookingId: booking._id,
            title: "Customer Disputed Service Price",
            message: `The customer has disputed the final price for booking ${booking.bookingNumber}. Reason: ${booking.priceDisputeReason}`,
            type: "price_disputed"
        });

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

        const normalizedBookingNumber = bookingNumber.trim().toUpperCase();

        // Atomically cancel only pending or accepted bookings.
        const booking = await Booking.findOneAndUpdate(
            {
                bookingNumber: normalizedBookingNumber,
                customerPhone,
                status: { $in: ["pending", "accepted"] }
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
            // Check ownership without revealing another customer's booking.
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

        // Notify the service provider.
        await notifyProvider({
            providerId: booking.provider,
            bookingId: booking._id,
            title: "Booking Cancelled",
            message: `Customer cancelled booking ${booking.bookingNumber}. Reason: ${reason.trim()}`,
            type: "booking_cancelled"
        });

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
