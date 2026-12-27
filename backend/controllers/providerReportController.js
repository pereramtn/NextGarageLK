const mongoose = require("mongoose");

const Provider = require("../models/Provider");
const ProviderReport = require("../models/ProviderReport");
const Booking = require("../models/Booking");

// Allowed provider report reasons
const VALID_REPORT_REASONS = [
    "fake_provider",
    "incorrect_information",
    "fraud_or_scam",
    "bad_behaviour",
    "poor_service",
    "unresponsive_provider",
    "other"
];

// Customer submits a provider report
const createProviderReport = async (req, res) => {
    try {
        const {
            providerId,
            bookingNumber,
            reason,
            description
        } = req.body;

        // ------------------------------------
        // 1. Validate customer identification
        // ------------------------------------

        const customerPhone = req.customer?.phone;

        if (
            typeof customerPhone !== "string" ||
            !customerPhone.trim()
        ) {
            return res.status(401).json({
                success: false,
                message: "Customer details are required."
            });
        }

        const normalizedPhone = customerPhone.trim();

        // ------------------------------------
        // 2. Validate provider ID
        // ------------------------------------

        if (
            typeof providerId !== "string" ||
            !mongoose.isValidObjectId(providerId)
        ) {
            return res.status(400).json({
                success: false,
                message: "A valid provider ID is required."
            });
        }

        // ------------------------------------
        // 3. Validate report reason
        // ------------------------------------

        if (
            typeof reason !== "string" ||
            !VALID_REPORT_REASONS.includes(reason)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid report reason."
            });
        }

        // ------------------------------------
        // 4. Validate description
        // ------------------------------------

        if (
            description !== undefined &&
            description !== null &&
            typeof description !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid report description."
            });
        }

        const reportDescription =
            typeof description === "string"
                ? description.trim()
                : "";

        if (reportDescription.length > 1000) {
            return res.status(400).json({
                success: false,
                message: "Description cannot exceed 1000 characters."
            });
        }

        // ------------------------------------
        // 5. Validate optional booking number
        // ------------------------------------

        let normalizedBookingNumber = null;

        if (
            bookingNumber !== undefined &&
            bookingNumber !== null &&
            bookingNumber !== ""
        ) {
            if (
                typeof bookingNumber !== "string" ||
                !bookingNumber.trim() ||
                bookingNumber.trim().length > 50
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid booking number."
                });
            }

            normalizedBookingNumber =
                bookingNumber.trim().toUpperCase();
        }

        // ------------------------------------
        // 6. Check provider exists
        // ------------------------------------

        const provider = await Provider.findById(providerId)
            .select("_id businessName");

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Service provider not found."
            });
        }

        // ------------------------------------
        // 7. Verify booking ownership if supplied
        // ------------------------------------

        let booking = null;

        if (normalizedBookingNumber) {
            booking = await Booking.findOne({
                bookingNumber: normalizedBookingNumber,
                provider: provider._id,
                customerPhone: normalizedPhone
            })
                .select("_id bookingNumber provider customerPhone")
                .lean();

            if (!booking) {
                return res.status(404).json({
                    success: false,
                    message: "Matching customer booking not found."
                });
            }
        }

        // ------------------------------------
        // 8. Create provider report
        // ------------------------------------

        const report = await ProviderReport.create({
            provider: provider._id,
            customerPhone: normalizedPhone,
            booking: booking ? booking._id : null,
            reason,
            description: reportDescription
        });

        // ------------------------------------
        // 9. Update provider report counter
        // ------------------------------------

        await Provider.updateOne(
            {
                _id: provider._id
            },
            {
                $inc: {
                    totalReports: 1
                }
            }
        );

        // ------------------------------------
        // 10. Send successful response
        // ------------------------------------

        return res.status(201).json({
            success: true,
            message: "Provider report submitted successfully.",
            report: {
                id: report._id,
                provider: report.provider,
                booking: report.booking,
                reason: report.reason,
                description: report.description,
                status: report.status,
                createdAt: report.createdAt
            }
        });

    } catch (error) {
        // ------------------------------------
        // Handle duplicate reports
        // ------------------------------------

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "You have already reported this service provider."
            });
        }

        console.error("Create provider report error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error while submitting provider report."
        });
    }
};

module.exports = {
    createProviderReport
};