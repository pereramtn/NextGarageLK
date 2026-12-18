
const crypto = require("crypto");
const mongoose = require("mongoose");

const Provider = require("../models/Provider");
const Service = require("../models/Service");
const Booking = require("../models/Booking");
const WalletTransaction = require("../models/WalletTransaction");
const SystemSetting = require("../models/SystemSetting");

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

// Create booking without customer registration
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
            typeof issueDescription !== "string"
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
            bookingNumber: generateBookingNumber(),
            provider: provider._id,
            service: selectedService ? selectedService._id : null,
            customerName: customerName.trim(),
            customerPhone: customerPhone.trim(),
            vehicleType: vehicleType.trim(),
            vehicleNumber: vehicleNumber
                ? String(vehicleNumber).trim()
                : "",
            issueDescription: issueDescription.trim(),
            customerLocation: {
                type: "Point",
                coordinates: [lng, lat]
            },
            locationAddress: locationAddress
                ? String(locationAddress).trim()
                : ""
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

        return res.status(500).json({
            success: false,
            message: "Unable to create booking."
        });
    }
};

// Customer checks booking status
const checkBookingStatus = async (req, res) => {
    try {
        const { bookingNumber, customerPhone } = req.query;

        if (
            typeof bookingNumber !== "string" ||
            typeof customerPhone !== "string" ||
            !bookingNumber.trim() ||
            !customerPhone.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Booking number and customer phone are required."
            });
        }

        const booking = await Booking.findOne({
            bookingNumber: bookingNumber.trim().toUpperCase(),
            customerPhone: customerPhone.trim()
        })
            .populate("provider", "businessName businessAddress phone")
            .populate("service", "serviceName category");

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "Booking not found. Please check your details."
            });
        }

        return res.status(200).json({
            success: true,
            booking: {
                bookingNumber: booking.bookingNumber,
                customerName: booking.customerName,
                provider: booking.provider,
                service: booking.service,
                vehicleType: booking.vehicleType,
                vehicleNumber: booking.vehicleNumber,
                issueDescription: booking.issueDescription,
                status: booking.status,
                rejectionReason: booking.rejectionReason,

                // Price information
                finalPrice: booking.finalPrice,
                priceSubmittedAt: booking.priceSubmittedAt,
                priceConfirmedAt: booking.priceConfirmedAt,
                priceDisputedAt: booking.priceDisputedAt,
                priceDisputeReason: booking.priceDisputeReason,

                createdAt: booking.createdAt,
                providerResponseAt: booking.providerResponseAt,
                serviceStartedAt: booking.serviceStartedAt,
                serviceFinishedAt: booking.serviceFinishedAt,
                completedAt: booking.completedAt
            }
        });

    } catch (error) {
        console.error("Check booking status error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve booking status."
        });
    }
};

// Customer confirms final service price
// Commission is deducted automatically within the same database transaction
const confirmBookingPrice = async (req, res) => {
    let session;

    try {
        const { bookingNumber, customerPhone } = req.body;

        if (
            typeof bookingNumber !== "string" ||
            typeof customerPhone !== "string" ||
            !bookingNumber.trim() ||
            !customerPhone.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Booking number and customer phone are required."
            });
        }

        // Start MongoDB transaction session
        session = await mongoose.startSession();

        let completedBooking = null;
        let commissionAmount = 0;
        let commissionRate = 0;
        let minimumWalletBalance = 0;
        let walletBalanceAfter = 0;
        let providerIsActive = false;

        await session.withTransaction(async () => {

            // 1. Find booking awaiting confirmation
            const booking = await Booking.findOne({
                bookingNumber: bookingNumber.trim().toUpperCase(),
                customerPhone: customerPhone.trim(),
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

            // Use actual database settings
            commissionRate = settings.commissionRate;
            minimumWalletBalance = settings.minimumWalletBalance;

            // 4. Calculate commission
            const calculatedCommission =
                (booking.finalPrice * commissionRate) / 100;

            commissionAmount = Math.round(
                (calculatedCommission + Number.EPSILON) * 100
            ) / 100;

            // 5. Calculate wallet balance
            const balanceBefore = Number(provider.walletBalance || 0);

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
            // Provider becomes inactive below the minimum balance.
            // A provider who was already inactive is not automatically activated.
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
            // Do not create a zero-value transaction.
            if (commissionAmount > 0) {
                await WalletTransaction.create(
                    [{
                        provider: provider._id,
                        booking: booking._id,
                        type: "commission",
                        direction: "debit",
                        amount: commissionAmount,
                        balanceBefore: balanceBefore,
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

        // 9. Return successful result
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

// Customer disputes final service price
const disputeBookingPrice = async (req, res) => {
    try {
        const { bookingNumber, customerPhone, reason } = req.body;

        if (
            typeof bookingNumber !== "string" ||
            typeof customerPhone !== "string" ||
            typeof reason !== "string" ||
            !bookingNumber.trim() ||
            !customerPhone.trim() ||
            !reason.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Booking number, customer phone and dispute reason are required."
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
                bookingNumber: bookingNumber.trim().toUpperCase(),
                customerPhone: customerPhone.trim(),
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

module.exports = {
    createBooking,
    checkBookingStatus,
    confirmBookingPrice,
    disputeBookingPrice
};
