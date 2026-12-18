
const mongoose = require("mongoose");

const Provider = require("../models/Provider");
const ProviderReport = require("../models/ProviderReport");
const Booking = require("../models/Booking");

// Submit a provider report
const createProviderReport = async (req, res) => {
    try {
        const {
            providerId,
            bookingNumber,
            reason,
            description
        } = req.body;

        const customerPhone = req.customer.phone;

        // Validate required fields
        if (!providerId || !reason) {
            return res.status(400).json({
                success: false,
                message: "Provider ID and report reason are required."
            });
        }

        // Validate provider ID
        if (!mongoose.Types.ObjectId.isValid(providerId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid provider ID."
            });
        }

        const validReasons = [
            "fake_provider",
            "incorrect_information",
            "fraud_or_scam",
            "bad_behaviour",
            "poor_service",
            "unresponsive_provider",
            "other"
        ];

        if (!validReasons.includes(reason)) {
            return res.status(400).json({
                success: false,
                message: "Invalid report reason."
            });
        }

        const reportDescription = description
            ? String(description).trim()
            : "";

        if (reportDescription.length > 1000) {
            return res.status(400).json({
                success: false,
                message: "Description cannot exceed 1000 characters."
            });
        }

        // Check provider exists
        const provider = await Provider.findById(providerId);

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Service provider not found."
            });
        }

        // Optional booking verification
        let booking = null;

        if (bookingNumber) {
            booking = await Booking.findOne({
                bookingNumber: String(bookingNumber).trim().toUpperCase(),
                provider: provider._id,
                customerPhone
            });

            if (!booking) {
                return res.status(404).json({
                    success: false,
                    message: "Matching customer booking not found."
                });
            }
        }

        // Create report
        const report = await ProviderReport.create({
            provider: provider._id,
            customerPhone,
            booking: booking ? booking._id : null,
            reason,
            description: reportDescription
        });

        // Update provider report counter
        await Provider.updateOne(
            { _id: provider._id },
            { $inc: { totalReports: 1 } }
        );

        return res.status(201).json({
            success: true,
            message: "Provider report submitted successfully.",
            report: {
                id: report._id,
                provider: report.provider,
                reason: report.reason,
                description: report.description,
                status: report.status,
                createdAt: report.createdAt
            }
        });

    } catch (error) {
        // Duplicate report protection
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
