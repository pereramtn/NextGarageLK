
const mongoose = require("mongoose");

const ProviderReport = require("../models/ProviderReport");

// Get all provider reports
const getAllProviderReports = async (req, res) => {
    try {
        const { status, providerId } = req.query;

        const filter = {};

        // Filter by report status
        if (status) {
            const validStatuses = [
                "pending",
                "under_review",
                "resolved",
                "dismissed"
            ];

            if (!validStatuses.includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid report status."
                });
            }

            filter.status = status;
        }

        // Filter by provider
        if (providerId) {
            if (!mongoose.Types.ObjectId.isValid(providerId)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid provider ID."
                });
            }

            filter.provider = providerId;
        }

        const reports = await ProviderReport.find(filter)
            .populate(
                "provider",
                "name phone businessName businessAddress totalReports"
            )
            .populate(
                "booking",
                "bookingNumber status createdAt"
            )
            .populate(
                "reviewedBy",
                "name email"
            )
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: reports.length,
            reports
        });

    } catch (error) {
        console.error("Get provider reports error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve provider reports."
        });
    }
};

module.exports = {
    getAllProviderReports
};
