
const mongoose = require("mongoose");

const Provider = require("../models/Provider");
const ProviderReport = require("../models/ProviderReport");
const SystemSetting = require("../models/SystemSetting");


// Get all provider reports
const getAllProviderReports = async (req, res) => {
    try {
        const { status, providerId } = req.query;

        const filter = {};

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


// Update provider report status
const updateProviderReportStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status, adminNote } = req.body;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid report ID."
            });
        }

        const validStatuses = [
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

        const note = adminNote ? String(adminNote).trim() : "";

        if (note.length > 1000) {
            return res.status(400).json({
                success: false,
                message: "Admin note cannot exceed 1000 characters."
            });
        }

        const report = await ProviderReport.findById(id);

        if (!report) {
            return res.status(404).json({
                success: false,
                message: "Provider report not found."
            });
        }

        // Update report
        report.status = status;
        report.adminNote = note;
        report.reviewedBy = req.user.id;
        report.reviewedAt = new Date();

        await report.save();

        let autoSuspended = false;
        let resolvedReportCount = 0;
        let reportThreshold = 3;

        // Automatic suspension check only for resolved reports
        if (status === "resolved") {

            // Get configured system threshold
            const settings = await SystemSetting.findOne({
                settingKey: "global"
            });

            reportThreshold =
                settings?.providerReportThreshold || 3;

            // Count only admin-confirmed reports
            resolvedReportCount = await ProviderReport.countDocuments({
                provider: report.provider,
                status: "resolved"
            });

            // Check whether threshold has been reached
            if (resolvedReportCount >= reportThreshold) {

                // Suspend provider only if not already blocked or suspended
                const suspensionResult = await Provider.updateOne(
                    {
                        _id: report.provider,
                        isBlocked: false,
                        adminAccessStatus: "allowed"
                    },
                    {
                        $set: {
                            isActive: false,
                            adminAccessStatus: "suspended",
                            suspensionReason:
                                "Automatically suspended after reaching the confirmed customer report threshold.",
                            suspendedAt: new Date(),
                            suspendedBy: req.user.id
                        }
                    }
                );

                autoSuspended =
                    suspensionResult.modifiedCount > 0;
            }
        }

        return res.status(200).json({
            success: true,
            message: "Provider report updated successfully.",
            report,
            automaticSuspension: {
                threshold: reportThreshold,
                resolvedReports: resolvedReportCount,
                providerAutomaticallySuspended: autoSuspended
            }
        });

    } catch (error) {
        console.error("Update provider report error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update provider report."
        });
    }
};

// Get provider report statistics
const getProviderReportStatistics = async (req, res) => {
    try {
        // Count reports by status
        const [
            totalReports,
            pendingReports,
            underReviewReports,
            resolvedReports,
            dismissedReports,
            suspendedProviders,
            topReportedProviders
        ] = await Promise.all([
            ProviderReport.countDocuments(),

            ProviderReport.countDocuments({
                status: "pending"
            }),

            ProviderReport.countDocuments({
                status: "under_review"
            }),

            ProviderReport.countDocuments({
                status: "resolved"
            }),

            ProviderReport.countDocuments({
                status: "dismissed"
            }),

            Provider.countDocuments({
                adminAccessStatus: "suspended",
                suspensionReason: {
                    $regex: "confirmed customer report threshold",
                    $options: "i"
                }
            }),

            ProviderReport.aggregate([
                {
                    $match: {
                        status: "resolved"
                    }
                },
                {
                    $group: {
                        _id: "$provider",
                        resolvedReports: {
                            $sum: 1
                        }
                    }
                },
                {
                    $sort: {
                        resolvedReports: -1
                    }
                },
                {
                    $limit: 5
                },
                {
                    $lookup: {
                        from: "providers",
                        localField: "_id",
                        foreignField: "_id",
                        as: "provider"
                    }
                },
                {
                    $unwind: {
                        path: "$provider",
                        preserveNullAndEmptyArrays: true
                    }
                },
                {
                    $project: {
                        _id: 0,
                        providerId: "$_id",
                        providerName: "$provider.name",
                        phone: "$provider.phone",
                        businessName: "$provider.businessName",
                        resolvedReports: 1
                    }
                }
            ])
        ]);

        return res.status(200).json({
            success: true,
            statistics: {
                totalReports,
                pendingReports,
                underReviewReports,
                resolvedReports,
                dismissedReports,
                suspendedProviders,
                topReportedProviders
            }
        });

    } catch (error) {
        console.error(
            "Get provider report statistics error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve provider report statistics."
        });
    }
};



module.exports = {
    getAllProviderReports,
    updateProviderReportStatus,
    getProviderReportStatistics
};
