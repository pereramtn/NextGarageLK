
const crypto = require("crypto");
const mongoose = require("mongoose");

const Provider = require("../models/Provider");
const Service = require("../models/Service");
const Booking = require("../models/Booking");
const SystemSetting = require("../models/SystemSetting");
const BookingCommission = require("../models/BookingCommission");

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

// VALIDATION HELPERS

const isValidCoordinateInput = (value) => (
    (typeof value === "string" || typeof value === "number") &&
    String(value).trim() !== "" &&
    Number.isFinite(Number(value))
);

const normalizeBookingNumber = (value) => {
    if (typeof value !== "string") return null;

    const normalized = value.trim().toUpperCase();

    return normalized.length > 0 && normalized.length <= 50
        ? normalized
        : null;
};

const hashGuestToken = (token) => {
    return crypto
        .createHash("sha256")
        .update(token)
        .digest("hex");
};

const safeTokenCompare = (storedHash, receivedToken) => {
    if (
        typeof storedHash !== "string" ||
        typeof receivedToken !== "string"
    ) {
        return false;
    }

    if (!/^[a-f0-9]{64}$/i.test(storedHash)) {
        return false;
    }

    if (
        receivedToken.length < 32 ||
        receivedToken.length > 256
    ) {
        return false;
    }

    const storedBuffer = Buffer.from(storedHash, "hex");
    const receivedBuffer = Buffer.from(
        hashGuestToken(receivedToken),
        "hex"
    );

    if (storedBuffer.length !== receivedBuffer.length) {
        return false;
    }

    return crypto.timingSafeEqual(
        storedBuffer,
        receivedBuffer
    );
};

// GET GUEST BOOKING USING TOKEN

const getGuestBooking = async (req, bookingNumber) => {
    const token = req.headers["x-guest-access-token"];

    if (
        typeof token !== "string" ||
        token.length < 32 ||
        token.length > 256
    ) {
        return {
            error: "A valid guest access token is required.",
            status: 401
        };
    }

    const normalizedNumber = normalizeBookingNumber(bookingNumber);

    if (!normalizedNumber) {
        return {
            error: "Valid booking number is required.",
            status: 400
        };
    }

    const booking = await Booking.findOne({
        bookingNumber: normalizedNumber
    }).select("+guestAccessTokenHash");

    if (!booking) {
        return {
            error: "Booking not found.",
            status: 404
        };
    }

    if (!safeTokenCompare(booking.guestAccessTokenHash, token)) {
        return {
            error: "Invalid guest access token.",
            status: 403
        };
    }

    return { booking };
};
// GUEST BOOKING RESPONSE

const buildGuestBookingResponse = (booking) => {
    const provider = booking.provider || {};
    const service = booking.service || {};

    const coordinates =
        booking.employeeTracking?.location?.coordinates;

    const hasValidLocation =
        Array.isArray(coordinates) &&
        coordinates.length === 2 &&
        Number.isFinite(Number(coordinates[0])) &&
        Number.isFinite(Number(coordinates[1]));

    const assignedEmployee = booking.assignedEmployee
        ? {
            name: booking.assignedEmployee.name || "",
            contactNumber:
                booking.assignedEmployee.contactNumber || "",
            assignedAt:
                booking.assignedEmployee.assignedAt || null
        }
        : null;

    const employeeTracking = {
        location: hasValidLocation
            ? {
                type: "Point",
                coordinates: [
                    Number(coordinates[0]),
                    Number(coordinates[1])
                ]
            }
            : null,

        isActive: Boolean(
            booking.employeeTracking?.isActive
        ),

        startedAt:
            booking.employeeTracking?.startedAt || null,

        lastUpdatedAt:
            booking.employeeTracking?.lastUpdatedAt || null,

        stoppedAt:
            booking.employeeTracking?.stoppedAt || null
    };

    const billing = booking.billing || {};

    const hasFinalBill =
        booking.finalPrice !== undefined &&
        booking.finalPrice !== null &&
        booking.priceSubmittedAt != null;

    const bill = hasFinalBill
        ? {
            finalPrice: Number(booking.finalPrice),

            garageFee: billing.garageFee ?? 0,
            travelFee: billing.travelFee ?? 0,
            subtotal: billing.subtotal ?? 0,
            discount: billing.discount ?? 0,
            total: billing.total ?? booking.finalPrice,

            distanceKm: billing.distanceKm ?? null,
            ratePerKm: billing.ratePerKm ?? null,

            paymentMethod: billing.paymentMethod || "",
            paymentMethodOther:
                billing.paymentMethodOther || "",

            billImageUrl: billing.billImageUrl || "",

            priceSubmittedAt:
                booking.priceSubmittedAt || null,

            priceDisputedAt:
                booking.priceDisputedAt || null,

            priceDisputeReason:
                booking.priceDisputeReason || ""
        }
        : null;

    return {
        bookingNumber: booking.bookingNumber,
        status: booking.status,

        customerName: booking.customerName,
        customerPhone: booking.customerPhone,

        vehicleType: booking.vehicleType,
        vehicleNumber: booking.vehicleNumber,
        issueDescription: booking.issueDescription,

        locationAddress: booking.locationAddress,

        provider: provider._id
            ? {
                businessName: provider.businessName || "",
                businessAddress: provider.businessAddress || "",
                phone: provider.phone || "",
                averageRating: provider.averageRating || 0
            }
            : null,

        providerName: provider.businessName || "",
        providerPhone: provider.phone || "",

        service: service._id
            ? {
                serviceName: service.serviceName || "",
                category: service.category || "",
                basePrice: service.basePrice ?? 0,
                priceType: service.priceType || ""
            }
            : null,

        rejectionReason: booking.rejectionReason || null,
        cancellationReason: booking.cancellationReason || null,

        // Frontend-compatible employee field
        assignedEmployee,

        // Keep the original alias too
        employee: assignedEmployee,

        // Frontend-compatible tracking field
        employeeTracking,

        // Keep the tracking alias too
        tracking: {
            ...employeeTracking,
            location: hasValidLocation
                ? {
                    longitude: Number(coordinates[0]),
                    latitude: Number(coordinates[1])
                }
                : null,

            jobStage: booking.jobStage || null,
            serviceStartedAt:
                booking.serviceStartedAt || null,
            arrivedAt: booking.arrivedAt || null,
            serviceFinishedAt:
                booking.serviceFinishedAt || null
        },

        jobStage: booking.jobStage || "not_started",

        serviceStartedAt:
            booking.serviceStartedAt || null,

        arrivedAt:
            booking.arrivedAt || null,

        serviceFinishedAt:
            booking.serviceFinishedAt || null,

        // Root-level bill fields for GuestHome
        finalPrice: hasFinalBill
            ? Number(booking.finalPrice)
            : null,

        garageFee: hasFinalBill
            ? billing.garageFee ?? 0
            : null,

        travelFee: hasFinalBill
            ? billing.travelFee ?? 0
            : null,

        subtotal: hasFinalBill
            ? billing.subtotal ?? 0
            : null,

        discount: hasFinalBill
            ? billing.discount ?? 0
            : null,

        total: hasFinalBill
            ? billing.total ?? booking.finalPrice
            : null,

        paymentMethod:
            hasFinalBill ? billing.paymentMethod || "" : "",

        paymentMethodOther:
            hasFinalBill
                ? billing.paymentMethodOther || ""
                : "",

        billImageUrl:
            hasFinalBill ? billing.billImageUrl || null : null,

        priceSubmittedAt:
            booking.priceSubmittedAt || null,

        // Nested bill object is also available
        bill,

        createdAt: booking.createdAt,
        updatedAt: booking.updatedAt,

        priceConfirmedAt:
            booking.priceConfirmedAt || null,

        priceDisputedAt:
            booking.priceDisputedAt || null,

        priceDisputeReason:
            booking.priceDisputeReason || null,

        completedAt:
            booking.completedAt || null,

        cancelledAt:
            booking.cancelledAt || null
    };
};

// CREATE BOOKING
// PUBLIC GUEST BOOKING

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

        const idempotencyKey = req.headers["idempotency-key"];
        const guestToken = req.headers["x-guest-access-token"];

        // Require idempotency key for guest bookings.

        if (
            typeof idempotencyKey !== "string" ||
            idempotencyKey.length < 8 ||
            idempotencyKey.length > 128 ||
            !/^[a-zA-Z0-9_-]+$/.test(idempotencyKey)
        ) {
            return res.status(400).json({
                success: false,
                message: "A valid idempotency key is required."
            });
        }

        // Guest token is generated by the frontend.
        // The raw token is never stored in MongoDB.

        if (
            typeof guestToken !== "string" ||
            guestToken.length < 32 ||
            guestToken.length > 256
        ) {
            return res.status(400).json({
                success: false,
                message: "A valid guest access token is required."
            });
        }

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

        if (
            (vehicleNumber != null &&
                typeof vehicleNumber !== "string") ||
            (locationAddress != null &&
                typeof locationAddress !== "string") ||
            (serviceId != null &&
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

        if (!/^[0-9+\-\s()]{7,20}$/.test(normalizedPhone)) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid phone number."
            });
        }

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
            lng < -180 || lng > 180 ||
            lat < -90 || lat > 90
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid location coordinates."
            });
        }

        if (!mongoose.isValidObjectId(providerId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid provider ID."
            });
        }

        // CHECK EXISTING IDEMPOTENT BOOKING

        const tokenHash = hashGuestToken(guestToken);

        const existingBooking = await Booking.findOne({
            idempotencyKey
        })
            .select("+guestAccessTokenHash")
            .populate("provider", "businessName");

        if (existingBooking) {
            const sameCustomer =
                existingBooking.customerPhone === normalizedPhone;

            const sameToken = safeTokenCompare(
                existingBooking.guestAccessTokenHash,
                guestToken
            );

            if (!sameCustomer || !sameToken) {
                return res.status(409).json({
                    success: false,
                    message: "This idempotency key has already been used."
                });
            }

            return res.status(200).json({
                success: true,
                duplicate: true,
                message: "This booking request has already been submitted.",

                guestAccessToken: guestToken,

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

        // PROVIDER ELIGIBILITY

        const provider = await Provider.findOne({
            _id: providerId,
            verificationStatus: "approved",
            documentStatus: "approved",
            isVerified: true,
            isActive: true,
            adminAccessStatus: "allowed",
            isBlocked: { $ne: true },
            commissionSuspended: { $ne: true }
        });

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "This service provider is currently unavailable."
            });
        }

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

        // OPTIONAL SERVICE SELECTION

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

            if (
                Array.isArray(selectedService.vehicleTypes) &&
                selectedService.vehicleTypes.length > 0
            ) {
                const serviceSupportsVehicle =
                    selectedService.vehicleTypes.some(
                        type =>
                            typeof type === "string" &&
                            type.toLowerCase() ===
                            normalizedVehicleType.toLowerCase()
                    );

                if (!serviceSupportsVehicle) {
                    return res.status(400).json({
                        success: false,
                        message: "This service does not support the selected vehicle type."
                    });
                }
            }
        }

        // CREATE BOOKING

        const booking = await Booking.create({
            idempotencyKey,
            guestAccessTokenHash: tokenHash,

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

            // Frontend must store this token securely for this booking.
            guestAccessToken: guestToken,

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

        if (error.code === 11000) {
            try {
                const idempotencyKey =
                    req.headers["idempotency-key"];

                const guestToken =
                    req.headers["x-guest-access-token"];

                const phone =
                    typeof req.body.customerPhone === "string"
                        ? req.body.customerPhone.trim()
                        : "";

                const existingBooking = await Booking.findOne({
                    idempotencyKey,
                    customerPhone: phone
                })
                    .select("+guestAccessTokenHash")
                    .populate("provider", "businessName");

                if (
                    existingBooking &&
                    safeTokenCompare(
                        existingBooking.guestAccessTokenHash,
                        guestToken
                    )
                ) {
                    return res.status(200).json({
                        success: true,
                        duplicate: true,
                        message: "This booking request has already been submitted.",
                        guestAccessToken: guestToken,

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
                    message: "This booking request conflicts with an existing record."
                });

            } catch (lookupError) {
                console.error("Duplicate booking lookup error:", lookupError);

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


const getGuestBookingStatus = async (req, res) => {
    try {
        const result = await getGuestBooking(
            req,
            req.query.bookingNumber
        );

        if (result.error) {
            return res.status(result.status).json({
                success: false,
                message: result.error
            });
        }

        const booking = await Booking.findById(result.booking._id)
            .populate(
                "provider",
                "businessName businessAddress phone averageRating"
            )
            .populate(
                "service",
                "serviceName category basePrice priceType"
            );

        return res.status(200).json({
            success: true,
            booking: buildGuestBookingResponse(booking)
        });

    } catch (error) {
        console.error("Guest booking status error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve guest booking status."
        });
    }
};


const getGuestBookingTracking = async (req, res) => {
    try {
        const result = await getGuestBooking(
            req,
            req.query.bookingNumber
        );

        if (result.error) {
            return res.status(result.status).json({
                success: false,
                message: result.error
            });
        }

        const booking = await Booking.findById(
            result.booking._id
        )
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

        console.log("GUEST TRACKING DEBUG:", {
            bookingNumber: req.query.bookingNumber,
            actualStatus: booking.status,
            jobStage: booking.jobStage,
            trackingActive: booking.employeeTracking?.isActive
        });

        const allowedStatuses = [
            "accepted",
            "in_progress",
            "awaiting_price_confirmation",
            "price_disputed",
            "completed"
        ];

        if (!allowedStatuses.includes(booking.status)) {
            return res.status(400).json({
                success: false,
                message: "Tracking is not available for this booking."
            });
        }

        const bookingData =
            buildGuestBookingResponse(booking);

        return res.status(200).json({
            success: true,

            booking: bookingData,

            tracking: {
                bookingNumber: booking.bookingNumber,
                status: booking.status,

                employee: bookingData.assignedEmployee,

                location: bookingData.tracking.location,

                isActive:
                    bookingData.employeeTracking.isActive,

                lastUpdatedAt:
                    bookingData.employeeTracking.lastUpdatedAt,

                jobStage: booking.jobStage || "not_started",

                serviceStartedAt:
                    booking.serviceStartedAt || null,

                arrivedAt:
                    booking.arrivedAt || null,

                serviceFinishedAt:
                    booking.serviceFinishedAt || null
            }
        });

    } catch (error) {
        console.error("Guest tracking error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve guest tracking information."
        });
    }
};


const confirmGuestBookingPrice = async (req, res) => {
    let session;

    try {
        const result = await getGuestBooking(
            req,
            req.body.bookingNumber
        );

        if (result.error) {
            return res.status(result.status).json({
                success: false,
                message: result.error
            });
        }

        session = await mongoose.startSession();

        let completedBooking = null;
        let commissionAmount = 0;
        let commissionRate = 0;

        await session.withTransaction(async () => {
            const booking = await Booking.findOne({
                _id: result.booking._id,
                status: "awaiting_price_confirmation",
                finalPrice: { $ne: null },
                priceSubmittedAt: { $ne: null }
            }).session(session);

            if (!booking) {
                throw new Error("BOOKING_NOT_AVAILABLE");
            }

            const provider = await Provider.findById(
                booking.provider
            ).session(session);

            if (!provider) {
                throw new Error("PROVIDER_NOT_FOUND");
            }

            const settings = await SystemSetting.findOne({
                settingKey: "global"
            }).session(session);

            if (!settings) {
                throw new Error("WALLET_SETTINGS_NOT_FOUND");
            }

            commissionRate = Number(settings.commissionRate);

            if (
                !Number.isFinite(commissionRate) ||
                commissionRate < 0 ||
                commissionRate > 100
            ) {
                throw new Error("INVALID_COMMISSION_RATE");
            }

            const finalPrice = Number(booking.finalPrice);

            if (!Number.isFinite(finalPrice) || finalPrice < 0) {
                throw new Error("INVALID_FINAL_PRICE");
            }

            commissionAmount = Math.round(
                (
                    (finalPrice * commissionRate / 100) +
                    Number.EPSILON
                ) * 100
            ) / 100;

            const now = new Date();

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

            await BookingCommission.create(
                [{
                    booking: booking._id,
                    provider: provider._id,

                    servicePrice: finalPrice,
                    commissionRate,
                    commissionAmount,

                    paidAmount: 0,
                    outstandingAmount: commissionAmount,

                    status: "unbilled",
                    confirmedAt: now
                }],
                { session }
            );

            completedBooking = updatedBooking;
        });

        await safeNotify(
            notifyCustomer,
            {
                customerPhone: completedBooking.customerPhone,
                bookingId: completedBooking._id,
                title: "Booking Completed",
                message: `Your booking ${completedBooking.bookingNumber} has been completed. Thank you for confirming the service price.`,
                type: "price_confirmed"
            },
            "Guest price confirmation"
        );

        await safeNotify(
            notifyProvider,
            {
                providerId: completedBooking.provider,
                bookingId: completedBooking._id,
                title: "Service Price Confirmed",
                message: `The customer has confirmed the final price for booking ${completedBooking.bookingNumber}. Commission of ${commissionAmount.toFixed(2)} (${commissionRate}%) has been recorded for your next weekly invoice.`,
                type: "price_confirmed"
            },
            "Guest price confirmation"
        );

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
                amount: commissionAmount,
                paidAmount: 0,
                outstandingAmount: commissionAmount,
                status: "unbilled"
            }
        });

    } catch (error) {
        console.error("Guest price confirmation error:", error);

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
                message: "Commission settings have not been initialized."
            });
        }

        if (
            error.message === "INVALID_COMMISSION_RATE" ||
            error.message === "INVALID_FINAL_PRICE"
        ) {
            return res.status(500).json({
                success: false,
                message: "Invalid commission settings or service price."
            });
        }

        if (
            error.code === 11000 &&
            error.keyPattern?.booking
        ) {
            return res.status(409).json({
                success: false,
                message: "Commission already exists for this booking."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to confirm booking and record commission."
        });

    } finally {
        if (session) {
            await session.endSession();
        }
    }
};

// GUEST: DISPUTE FINAL PRICE

const disputeGuestBookingPrice = async (req, res) => {
    try {
        const { bookingNumber, reason } = req.body;

        if (
            typeof reason !== "string" ||
            !reason.trim() ||
            reason.trim().length > 500
        ) {
            return res.status(400).json({
                success: false,
                message: "A valid dispute reason is required."
            });
        }

        const result = await getGuestBooking(req, bookingNumber);

        if (result.error) {
            return res.status(result.status).json({
                success: false,
                message: result.error
            });
        }

        const now = new Date();

        const booking = await Booking.findOneAndUpdate(
            {
                _id: result.booking._id,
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
            "Guest price dispute"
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
        console.error("Guest price dispute error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to submit price dispute."
        });
    }
};

// GUEST: CANCEL BOOKING

const cancelGuestBooking = async (req, res) => {
    try {
        const { bookingNumber, reason } = req.body;

        if (
            typeof reason !== "string" ||
            !reason.trim() ||
            reason.trim().length > 500
        ) {
            return res.status(400).json({
                success: false,
                message: "A valid cancellation reason is required."
            });
        }

        const result = await getGuestBooking(req, bookingNumber);

        if (result.error) {
            return res.status(result.status).json({
                success: false,
                message: result.error
            });
        }

        const booking = await Booking.findOneAndUpdate(
            {
                _id: result.booking._id,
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
            return res.status(409).json({
                success: false,
                message: "This booking can no longer be cancelled."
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
            "Guest booking cancellation"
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
        console.error("Guest cancellation error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to cancel booking."
        });
    }
};


const checkBookingStatus = async (req, res) => {
    try {
        const bookingNumber =
            normalizeBookingNumber(req.query.bookingNumber);

        if (!bookingNumber) {
            return res.status(400).json({
                success: false,
                message: "Booking number is required."
            });
        }

        const booking = await Booking.findOne({
            bookingNumber,
            customerPhone: req.customer.phone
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

// REGISTERED CUSTOMER: CONFIRM FINAL PRICE

const confirmBookingPrice = async (req, res) => {
    let session;

    try {
        const bookingNumber =
            normalizeBookingNumber(req.body.bookingNumber);

        if (!bookingNumber) {
            return res.status(400).json({
                success: false,
                message: "Booking number is required."
            });
        }

        const customerPhone = req.customer.phone;

        session = await mongoose.startSession();

        let completedBooking = null;
        let commissionAmount = 0;
        let commissionRate = 0;

        await session.withTransaction(async () => {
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

            const provider = await Provider.findById(
                booking.provider
            ).session(session);

            if (!provider) {
                throw new Error("PROVIDER_NOT_FOUND");
            }

            const settings = await SystemSetting.findOne({
                settingKey: "global"
            }).session(session);

            if (!settings) {
                throw new Error("WALLET_SETTINGS_NOT_FOUND");
            }

            commissionRate = Number(settings.commissionRate);

            if (
                !Number.isFinite(commissionRate) ||
                commissionRate < 0 ||
                commissionRate > 100
            ) {
                throw new Error("INVALID_COMMISSION_RATE");
            }

            const finalPrice = Number(booking.finalPrice);

            if (!Number.isFinite(finalPrice) || finalPrice < 0) {
                throw new Error("INVALID_FINAL_PRICE");
            }

            commissionAmount = Math.round(
                (
                    (finalPrice * commissionRate / 100) +
                    Number.EPSILON
                ) * 100
            ) / 100;

            const now = new Date();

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

            await BookingCommission.create(
                [{
                    booking: booking._id,
                    provider: provider._id,
                    servicePrice: finalPrice,
                    commissionRate,
                    commissionAmount,
                    paidAmount: 0,
                    outstandingAmount: commissionAmount,
                    status: "unbilled",
                    confirmedAt: now
                }],
                { session }
            );

            completedBooking = updatedBooking;
        });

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
                message: `The customer has confirmed the final price for booking ${completedBooking.bookingNumber}. Commission of ${commissionAmount.toFixed(2)} (${commissionRate}%) has been recorded for your next weekly invoice.`,
                type: "price_confirmed"
            },
            "Provider price confirmation"
        );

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
                amount: commissionAmount,
                paidAmount: 0,
                outstandingAmount: commissionAmount,
                status: "unbilled"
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
                message: "Commission settings have not been initialized."
            });
        }

        if (
            error.message === "INVALID_COMMISSION_RATE" ||
            error.message === "INVALID_FINAL_PRICE"
        ) {
            return res.status(500).json({
                success: false,
                message: "Invalid commission settings or service price."
            });
        }

        if (
            error.code === 11000 &&
            error.keyPattern?.booking
        ) {
            return res.status(409).json({
                success: false,
                message: "Commission already exists for this booking."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to confirm booking and record commission."
        });

    } finally {
        if (session) {
            await session.endSession();
        }
    }
};

// =========================================
// REGISTERED CUSTOMER: DISPUTE PRICE
// =========================================

const disputeBookingPrice = async (req, res) => {
    try {
        const bookingNumber =
            normalizeBookingNumber(req.body.bookingNumber);

        const reason = req.body.reason;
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
                message: "Dispute reason exceeds the allowed length."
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

// =========================================
// REGISTERED CUSTOMER: BOOKING HISTORY
// =========================================

const getMyBookings = async (req, res) => {
    try {
        const customerPhone = req.customer.phone;
        const rawBookingNumber = req.query.bookingNumber;

        const filter = { customerPhone };

        if (rawBookingNumber !== undefined) {
            const bookingNumber =
                normalizeBookingNumber(rawBookingNumber);

            if (!bookingNumber) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid booking number."
                });
            }

            filter.bookingNumber = bookingNumber;
        }

        const bookings = await Booking.find(filter)
            .populate(
                "provider",
                "businessName businessAddress phone averageRating"
            )
            .populate(
                "service",
                "serviceName category basePrice priceType"
            )
            .sort({ createdAt: -1 })
            .limit(100);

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

// =========================================
// REGISTERED CUSTOMER: LIVE TRACKING
// =========================================

const getCustomerBookingTracking = async (req, res) => {
    try {
        const bookingNumber = normalizeBookingNumber(
            req.query.bookingNumber || req.customer.bookingNumber
        );

        if (!bookingNumber) {
            return res.status(400).json({
                success: false,
                message: "Booking number is required."
            });
        }

        const booking = await Booking.findOne({
            bookingNumber,
            customerPhone: req.customer.phone
        }).select(
            "bookingNumber status assignedEmployee employeeTracking jobStage serviceStartedAt arrivedAt serviceFinishedAt"
        );

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "Booking not found."
            });
        }

        const allowedStatuses = [
            "accepted",
            "in_progress",
            "awaiting_price_confirmation",
            "price_disputed",
            "completed"
        ];

        if (!allowedStatuses.includes(booking.status)) {
            return res.status(400).json({
                success: false,
                message: "Tracking is not available for this booking."
            });
        }

        const coordinates =
            booking.employeeTracking?.location?.coordinates;

        const hasValidLocation =
            Array.isArray(coordinates) &&
            coordinates.length === 2 &&
            Number.isFinite(coordinates[0]) &&
            Number.isFinite(coordinates[1]);

        return res.status(200).json({
            success: true,

            tracking: {
                bookingNumber: booking.bookingNumber,
                status: booking.status,

                employee: booking.assignedEmployee
                    ? {
                        name: booking.assignedEmployee.name,
                        contactNumber:
                            booking.assignedEmployee.contactNumber
                    }
                    : null,

                location: hasValidLocation
                    ? {
                        longitude: coordinates[0],
                        latitude: coordinates[1]
                    }
                    : null,

                isActive: Boolean(
                    booking.employeeTracking?.isActive
                ),

                lastUpdatedAt:
                    booking.employeeTracking?.lastUpdatedAt || null,

                jobStage: booking.jobStage,
                serviceStartedAt: booking.serviceStartedAt || null,
                arrivedAt: booking.arrivedAt || null,
                serviceFinishedAt:
                    booking.serviceFinishedAt || null
            }
        });

    } catch (error) {
        console.error("Customer booking tracking error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve live tracking information."
        });
    }
};

// =========================================
// REGISTERED CUSTOMER: CANCEL BOOKING
// =========================================

const cancelBooking = async (req, res) => {
    try {
        const { bookingNumber: rawBookingNumber, reason } = req.body;

        const bookingNumber =
            normalizeBookingNumber(rawBookingNumber);

        const customerPhone = req.customer.phone;

        if (
            !bookingNumber ||
            typeof reason !== "string" ||
            !reason.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid booking number and cancellation reason are required."
            });
        }

        if (reason.trim().length > 500) {
            return res.status(400).json({
                success: false,
                message: "Cancellation reason exceeds the allowed length."
            });
        }

        const booking = await Booking.findOneAndUpdate(
            {
                bookingNumber,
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
            const existingBooking = await Booking.findOne({
                bookingNumber,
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

// =========================================
// EXPORT CONTROLLERS
// =========================================

module.exports = {
    // Public guest booking
    createBooking,
    getGuestBookingStatus,
    getGuestBookingTracking,
    confirmGuestBookingPrice,
    disputeGuestBookingPrice,
    cancelGuestBooking,

    // Registered customer
    checkBookingStatus,
    confirmBookingPrice,
    disputeBookingPrice,
    getMyBookings,
    getCustomerBookingTracking,
    cancelBooking
};
