
const mongoose = require("mongoose");

const Booking = require("../models/Booking");
const Provider = require("../models/Provider");
const SystemSetting = require("../models/SystemSetting");

const fs = require("fs");
const path = require("path");

const { notifyCustomer } = require("../services/notificationService");
const { getRoadDistance } = require("../services/routeDistanceService");

// =====================================
// COMMON HELPERS
// =====================================

const isValidId = (id) =>
    typeof id === "string" && mongoose.isValidObjectId(id);

const roundMoney = (value) =>
    Math.round((value + Number.EPSILON) * 100) / 100;

const isValidCoordinate = (value, min, max) =>
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= min &&
    value <= max;

const validateCoordinates = (coordinates) =>
    Array.isArray(coordinates) &&
    coordinates.length === 2 &&
    isValidCoordinate(coordinates[0], -180, 180) &&
    isValidCoordinate(coordinates[1], -90, 90);

// =====================================
// CUSTOMER NOTIFICATION
// =====================================

const sendCustomerNotification = async (data) => {
    try {
        await notifyCustomer(data);
    } catch (error) {
        console.error("Customer notification error:", error);
    }
};

// =====================================
// PROVIDER APPROVAL
// =====================================

const getApprovedProvider = async (providerId) =>
    Provider.findOne({
        _id: providerId,
        verificationStatus: "approved",
        documentStatus: "approved",
        isVerified: true,
        adminAccessStatus: { $ne: "suspended" },
        isBlocked: { $ne: true },
        commissionSuspended: { $ne: true }
    }).select("_id isActive location");

const getEligibleProvider = async (providerId) =>
    Provider.findOne({
        _id: providerId,
        verificationStatus: "approved",
        documentStatus: "approved",
        isVerified: true,
        isActive: true,
        adminAccessStatus: { $ne: "suspended" },
        isBlocked: { $ne: true },
        commissionSuspended: { $ne: true }
    }).select("_id isActive location");

const checkProviderApproval = async (providerId) =>
    getApprovedProvider(providerId);

// =====================================
// SEARCH FILTER HELPERS
// =====================================

const validateOptionalQueryString = (
    value,
    fieldName,
    maxLength
) => {
    if (value === undefined) {
        return { valid: true, value: null };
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

const escapeRegex = (value) =>
    value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// =====================================
// SRI LANKA DATE HELPERS
// =====================================

const parseSriLankaDate = (value) => {
    if (
        typeof value !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value)
    ) {
        return null;
    }

    const [year, month, day] = value.split("-").map(Number);

    const dateCheck = new Date(0);

    dateCheck.setUTCFullYear(year, month - 1, day);
    dateCheck.setUTCHours(0, 0, 0, 0);

    if (
        dateCheck.getUTCFullYear() !== year ||
        dateCheck.getUTCMonth() !== month - 1 ||
        dateCheck.getUTCDate() !== day
    ) {
        return null;
    }

    return new Date(
        dateCheck.getTime() - 330 * 60 * 1000
    );
};

const getNextSriLankaDate = (date) =>
    new Date(date.getTime() + 24 * 60 * 60 * 1000);

// =====================================
// SOCKET.IO HELPERS
// =====================================

const getSocketIO = (req) => req.app.get("io");

const getBookingRoom = (bookingId) =>
    `booking:${bookingId}`;

// =====================================
// GET PROVIDER BOOKINGS
// =====================================

const getProviderBookings = async (req, res) => {
    try {
        const provider = await checkProviderApproval(req.user.id);

        if (!provider) {
            return res.status(403).json({
                success: false,
                message: "Your provider account is not approved or is currently restricted."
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

        if (
            startDate !== undefined ||
            endDate !== undefined
        ) {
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
                    currentPage > 1 ? currentPage - 1 : null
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

// =====================================
// GET INDIVIDUAL BOOKING DETAILS
// =====================================

const getProviderBookingDetails = async (req, res) => {
    try {
        const provider = await checkProviderApproval(req.user.id);

        if (!provider) {
            return res.status(403).json({
                success: false,
                message: "Your provider account is not approved or is currently restricted."
            });
        }

        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid booking ID."
            });
        }

        const booking = await Booking.findOne({
            _id: req.params.id,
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

// =====================================
// GET PROVIDER BOOKING STATISTICS
// =====================================

const getProviderBookingStatistics = async (req, res) => {
    try {
        const provider = await checkProviderApproval(req.user.id);

        if (!provider) {
            return res.status(403).json({
                success: false,
                message: "Your provider account is not approved or is currently restricted."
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

// =====================================
// ACCEPT BOOKING + ASSIGN EMPLOYEE
// =====================================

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
                message: "Your account must be approved and online to accept new bookings."
            });
        }

        const {
            employeeName,
            employeeContactNumber
        } = req.body;

        if (
            typeof employeeName !== "string" ||
            employeeName.trim().length < 2 ||
            employeeName.trim().length > 100
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid employee name."
            });
        }

        if (
            typeof employeeContactNumber !== "string" ||
            !/^[+]?[\d\s()-]{7,20}$/.test(
                employeeContactNumber.trim()
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid employee contact number."
            });
        }

        const now = new Date();

        const booking = await Booking.findOneAndUpdate(
            {
                _id: req.params.id,
                provider: provider._id,
                status: "pending"
            },
            {
                $set: {
                    status: "accepted",
                    providerResponseAt: now,
                    assignedEmployee: {
                        name: employeeName.trim(),
                        contactNumber: employeeContactNumber.trim(),
                        assignedAt: now
                    }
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
                message: "Booking not found, already processed, or cancelled."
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
                        providerResponseAt: null,
                        assignedEmployee: {
                            name: "",
                            contactNumber: "",
                            assignedAt: null
                        }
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
            message:
                `Your booking has been accepted. ` +
                `Assigned employee: ${employeeName.trim()}. ` +
                `Contact: ${employeeContactNumber.trim()}.`,
            type: "booking_accepted"
        });

        return res.status(200).json({
            success: true,
            message: "Booking accepted and employee assigned successfully.",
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

// =====================================
// REJECT BOOKING
// =====================================

const rejectBooking = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid booking ID."
            });
        }

        const provider = await getApprovedProvider(req.user.id);

        if (!provider) {
            return res.status(403).json({
                success: false,
                message: "Your provider account is not eligible to reject bookings."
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
                message: "Rejection reason cannot exceed 500 characters."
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

// =====================================
// START SERVICE + ACTIVATE TRACKING
// =====================================

const startService = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid booking ID."
            });
        }

        const provider = await getApprovedProvider(req.user.id);

        if (!provider) {
            return res.status(403).json({
                success: false,
                message: "Your provider account is not eligible to start this service."
            });
        }

        const now = new Date();

        const booking = await Booking.findOneAndUpdate(
            {
                _id: req.params.id,
                provider: provider._id,
                status: "accepted",
                "assignedEmployee.name": { $exists: true, $ne: "" },
                "assignedEmployee.contactNumber": { $exists: true, $ne: "" }
            },
            {
                $set: {
                    status: "in_progress",
                    serviceStartedAt: now,
                    jobStage: "travelling",
                    "employeeTracking.isActive": true,
                    "employeeTracking.startedAt": now,
                    "employeeTracking.lastUpdatedAt": now,
                    "employeeTracking.stoppedAt": null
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
                message: "Accepted booking with an assigned employee was not found."
            });
        }

        const employeeName = booking.assignedEmployee.name;
        const employeeContact = booking.assignedEmployee.contactNumber;

        await sendCustomerNotification({
            customerPhone: booking.customerPhone,
            bookingId: booking._id,
            title: "Service Started",
            message:
                `Your service has started. Employee: ${employeeName}. ` +
                `Contact: ${employeeContact}. You can now track the employee's location.`,
            type: "service_started"
        });

        return res.status(200).json({
            success: true,
            message: "Service started and employee tracking activated.",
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

// =====================================
// UPDATE EMPLOYEE LIVE GPS LOCATION
// =====================================

const updateEmployeeLocation = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid booking ID."
            });
        }

        const { longitude, latitude } = req.body;

        if (
            !isValidCoordinate(longitude, -180, 180) ||
            !isValidCoordinate(latitude, -90, 90)
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid longitude and latitude are required."
            });
        }

        const provider = await getApprovedProvider(req.user.id);

        if (!provider) {
            return res.status(403).json({
                success: false,
                message: "Your provider account is restricted."
            });
        }

        const now = new Date();

        const booking = await Booking.findOneAndUpdate(
            {
                _id: req.params.id,
                provider: provider._id,
                status: "in_progress",
                "employeeTracking.isActive": true
            },
            {
                $set: {
                    "employeeTracking.location": {
                        type: "Point",
                        coordinates: [longitude, latitude]
                    },
                    "employeeTracking.lastUpdatedAt": now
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
                message: "Active tracking booking not found."
            });
        }

        const locationData = {
            bookingId: booking._id.toString(),
            longitude,
            latitude,
            lastUpdatedAt: now
        };

        // Send live GPS update to the booking room.
        // Customer room joining must be authenticated separately.

        const io = getSocketIO(req);

        if (io) {
            io.to(getBookingRoom(booking._id)).emit(
                "employee:location",
                locationData
            );
        }

        return res.status(200).json({
            success: true,
            message: "Employee location updated.",
            location: booking.employeeTracking.location,
            lastUpdatedAt: booking.employeeTracking.lastUpdatedAt
        });

    } catch (error) {
        console.error("Update employee location error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to update employee location."
        });
    }
};

// =====================================
// FINISH JOB
// =====================================

const finishService = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid booking ID."
            });
        }

        const provider = await getApprovedProvider(req.user.id);

        if (!provider) {
            return res.status(403).json({
                success: false,
                message: "Your provider account is not eligible to finish this service."
            });
        }

        const now = new Date();

        const booking = await Booking.findOneAndUpdate(
            {
                _id: req.params.id,
                provider: provider._id,
                status: "in_progress",
                jobStage: { $ne: "finished" }
            },
            {
                $set: {
                    jobStage: "finished",
                    serviceFinishedAt: now,
                    "employeeTracking.isActive": false,
                    "employeeTracking.stoppedAt": now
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
                message: "Active booking not found or job already finished."
            });
        }

        const io = getSocketIO(req);

        if (io) {
            io.to(getBookingRoom(booking._id)).emit(
                "employee:tracking_stopped",
                {
                    bookingId: booking._id.toString(),
                    stoppedAt: now
                }
            );
        }

        return res.status(200).json({
            success: true,
            message: "Job finished. You can now prepare the final bill.",
            booking
        });

    } catch (error) {
        console.error("Finish service error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to finish service."
        });
    }
};

// =====================================
// SUBMIT FINAL BILL
// =====================================

// Backend calculates:
// Garage -> Customer OSRM road distance
// Travel fee = distance x admin rate
// Minimum travel fee is applied.
//
// Client cannot control distance, travel fee,
// rate, subtotal or total.

// =====================================
// SUBMIT / RESUBMIT FINAL BILL
// =====================================

const submitFinalPrice = async (req, res) => {
    let receiptSaved = false;

    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid booking ID."
            });
        }

        const provider = await getApprovedProvider(req.user.id);

        if (!provider) {
            return res.status(403).json({
                success: false,
                message: "Your provider account is not eligible to submit the final bill."
            });
        }

        // RECEIPT IS REQUIRED
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Please upload the bill receipt."
            });
        }

        // MULTIPART FORM DATA VALUES ARE STRINGS
        const parseAmount = (value) => {
            if (
                value === undefined ||
                value === null ||
                String(value).trim() === ""
            ) {
                return null;
            }

            const number = Number(value);

            return Number.isFinite(number) ? number : null;
        };

        const garageFee = parseAmount(req.body.garageFee);
        const discount =
            req.body.discount === undefined ||
            String(req.body.discount).trim() === ""
                ? 0
                : parseAmount(req.body.discount);

        if (garageFee === null || garageFee < 0) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid garage fee."
            });
        }

        if (discount === null || discount < 0) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid discount."
            });
        }

        const paymentMethod = req.body.paymentMethod;
        const paymentMethodOther =
            typeof req.body.paymentMethodOther === "string"
                ? req.body.paymentMethodOther.trim()
                : "";

        const validPaymentMethods = [
            "cash",
            "bank_transfer",
            "card",
            "other"
        ];

        if (!validPaymentMethods.includes(paymentMethod)) {
            return res.status(400).json({
                success: false,
                message: "Please select a valid payment method."
            });
        }

        if (paymentMethodOther.length > 100) {
            return res.status(400).json({
                success: false,
                message: "Invalid other payment method."
            });
        }

        if (
            paymentMethod === "other" &&
            !paymentMethodOther
        ) {
            return res.status(400).json({
                success: false,
                message: "Please specify the payment method."
            });
        }

        // CHECK FINISHED BOOKING
        // Allow both first submission and disputed bill resubmission.

        const existingBooking = await Booking.findOne({
            _id: req.params.id,
            provider: provider._id,
            status: {
                $in: ["in_progress", "price_disputed"]
            },
            jobStage: "finished"
        });

        if (!existingBooking) {
            return res.status(404).json({
                success: false,
                message: "Finished booking not found or bill cannot be submitted."
            });
        }

        // PROVIDER GARAGE -> CUSTOMER LOCATION

        const garageCoordinates =
            provider.location?.coordinates;

        const customerCoordinates =
            existingBooking.customerLocation?.coordinates;

        if (
            !validateCoordinates(garageCoordinates) ||
            !validateCoordinates(customerCoordinates)
        ) {
            return res.status(400).json({
                success: false,
                message: "Garage or customer location is invalid. Unable to calculate travel fee."
            });
        }

        // GET ADMIN TRAVEL FEE SETTINGS

        const settings = await SystemSetting.findOne({
            settingKey: "global"
        });

        if (!settings) {
            return res.status(500).json({
                success: false,
                message: "Travel fee settings have not been configured."
            });
        }

        const ratePerKm = Number(settings.travelFeePerKm);
        const minimumTravelFee = Number(settings.minimumTravelFee);

        if (
            !Number.isFinite(ratePerKm) ||
            ratePerKm < 0 ||
            !Number.isFinite(minimumTravelFee) ||
            minimumTravelFee < 0
        ) {
            return res.status(500).json({
                success: false,
                message: "Invalid travel fee configuration."
            });
        }

        // GET ROAD DISTANCE

        let route;

        try {
            route = await getRoadDistance(
                garageCoordinates,
                customerCoordinates
            );
        } catch (distanceError) {
            console.error(
                "Road distance calculation error:",
                distanceError
            );

            return res.status(503).json({
                success: false,
                message: "Unable to calculate road distance. Please try again later."
            });
        }

        const exactDistanceKm = route.distanceKm;

        if (
            !Number.isFinite(exactDistanceKm) ||
            exactDistanceKm < 0
        ) {
            return res.status(503).json({
                success: false,
                message: "Invalid road distance returned by routing service."
            });
        }

        const distanceKm = roundMoney(exactDistanceKm);

        // BACKEND CALCULATES TRAVEL FEE
        const calculatedTravelFee = roundMoney(
            exactDistanceKm * ratePerKm
        );

        const travelFee = roundMoney(
            Math.max(
                minimumTravelFee,
                calculatedTravelFee
            )
        );

        // CALCULATE FINAL BILL

        const safeGarageFee = roundMoney(garageFee);
        const safeDiscount = roundMoney(discount);

        const subtotal = roundMoney(
            travelFee + safeGarageFee
        );

        if (safeDiscount > subtotal) {
            return res.status(400).json({
                success: false,
                message: "Discount cannot be greater than the subtotal."
            });
        }

        const total = roundMoney(
            subtotal - safeDiscount
        );

        // SAVE LOCAL RECEIPT PATH
        const billImageUrl =
            `/uploads/booking-receipts/${req.file.filename}`;

        const now = new Date();

        // ATOMIC SUBMISSION
        // This also allows a provider to resubmit a disputed bill.

        const booking = await Booking.findOneAndUpdate(
            {
                _id: existingBooking._id,
                provider: provider._id,
                status: {
                    $in: ["in_progress", "price_disputed"]
                },
                jobStage: "finished",
                $or: [
                    {
                        status: "price_disputed"
                    },
                    {
                        status: "in_progress",
                        finalPrice: null,
                        priceSubmittedAt: null
                    }
                ]
            },
            {
                $set: {
                    status: "awaiting_price_confirmation",
                    finalPrice: total,
                    priceSubmittedAt: now,

                    priceDisputeReason: "",
                    priceDisputedAt: null,

                    billing: {
                        distanceKm,
                        ratePerKm,
                        travelFee,
                        garageFee: safeGarageFee,
                        discount: safeDiscount,
                        subtotal,
                        total,
                        billImageUrl,
                        paymentMethod,
                        paymentMethodOther:
                            paymentMethod === "other"
                                ? paymentMethodOther
                                : ""
                    }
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
                message: "Booking status changed or bill was already submitted."
            });
        }

        receiptSaved = true;

        // NOTIFY CUSTOMER

        await sendCustomerNotification({
            customerPhone: booking.customerPhone,
            bookingId: booking._id,
            title: "Final Bill Submitted",
            message:
                `Your final bill is ready. ` +
                `Road distance: ${distanceKm.toFixed(2)} km. ` +
                `Travel fee: Rs. ${travelFee.toFixed(2)}. ` +
                `Garage fee: Rs. ${safeGarageFee.toFixed(2)}. ` +
                `Discount: Rs. ${safeDiscount.toFixed(2)}. ` +
                `Total: Rs. ${total.toFixed(2)}. ` +
                `Please review and confirm the bill.`,
            type: "price_submitted"
        });

        return res.status(200).json({
            success: true,
            message: "Final bill submitted successfully. Waiting for customer confirmation.",
            booking,
            bill: {
                distanceKm,
                durationMinutes: route.durationMinutes,
                ratePerKm,
                travelFee,
                garageFee: safeGarageFee,
                discount: safeDiscount,
                subtotal,
                total,
                billImageUrl,
                paymentMethod,
                paymentMethodOther:
                    paymentMethod === "other"
                        ? paymentMethodOther
                        : ""
            }
        });

    } catch (error) {
        console.error("Submit final bill error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to submit final bill."
        });

    } finally {
        // DELETE UPLOADED FILE IF BILL SUBMISSION FAILED
        if (!receiptSaved && req.file?.path) {
            try {
                await fs.promises.unlink(req.file.path);
            } catch (cleanupError) {
                if (cleanupError.code !== "ENOENT") {
                    console.error(
                        "Receipt cleanup error:",
                        cleanupError
                    );
                }
            }
        }
    }
};

// =====================================
// EXPORT CONTROLLERS
// =====================================

module.exports = {
    getProviderBookings,
    getProviderBookingDetails,
    getProviderBookingStatistics,
    acceptBooking,
    rejectBooking,
    startService,
    updateEmployeeLocation,
    finishService,
    submitFinalPrice
};
