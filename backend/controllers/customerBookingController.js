
const crypto = require("crypto");
const Provider = require("../models/Provider");
const Service = require("../models/Service");
const Booking = require("../models/Booking");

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

        // Check provider eligibility at booking creation time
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

        // Check that the selected vehicle is supported
        const supportedVehicle = provider.vehicleTypes.some(
            type => type.toLowerCase() === vehicleType.trim().toLowerCase()
        );

        if (!supportedVehicle) {
            return res.status(400).json({
                success: false,
                message: "This provider does not support the selected vehicle type."
            });
        }

        // Service selection is optional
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

        res.status(201).json({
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

        res.status(500).json({
            success: false,
            message: "Unable to create booking.",
            error: error.message
        });
    }
};

// Customer checks booking status
const checkBookingStatus = async (req, res) => {
    try {
        const { bookingNumber, customerPhone } = req.query;

        if (!bookingNumber || !customerPhone) {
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

        res.status(200).json({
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
                createdAt: booking.createdAt,
                providerResponseAt: booking.providerResponseAt,
                completedAt: booking.completedAt
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to retrieve booking status.",
            error: error.message
        });
    }
};

module.exports = {
    createBooking,
    checkBookingStatus
};
