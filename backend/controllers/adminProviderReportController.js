
const mongoose = require("mongoose");

const Provider = require("../models/Provider");
const ProviderReport = require("../models/ProviderReport");
const SystemSetting = require("../models/SystemSetting");


// DEFAULT REPORT SUSPENSION THRESHOLD
const DEFAULT_REPORT_THRESHOLD = 3;

// VALID REPORT STATUSES
const VALID_REPORT_STATUSES = [
    "pending",
    "under_review",
    "resolved",
    "dismissed"
];


// GET ALL PROVIDER REPORTS
const getAllProviderReports = async (req, res) => {
    try {
        const { status, providerId } = req.query;

        const filter = {};

        // Validate status
        if (status !== undefined && status !== "") {
            if (
                typeof status !== "string" ||
                !VALID_REPORT_STATUSES.includes(status)
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid report status."
                });
            }

            filter.status = status;
        }

        // Validate provider ID
        if (providerId !== undefined && providerId !== "") {
            if (
                typeof providerId !== "string" ||
                !mongoose.isValidObjectId(providerId)
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid provider ID."
                });
            }

            filter.provider = providerId;
        }

        // Pagination
        const page = Number(req.query.page) || 1;
        const limit = Number(req.query.limit) || 50;

        if (
            !Number.isInteger(page) ||
            !Number.isInteger(limit) ||
            page < 1 ||
            limit < 1 ||
            limit > 100
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid pagination parameters."
            });
        }

        const skip = (page - 1) * limit;

        const [reports, totalReports] = await Promise.all([
            ProviderReport.find(filter)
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
                .sort({
                    createdAt: -1,
                    _id: -1
                })
                .skip(skip)
                .limit(limit)
                .lean(),

            ProviderReport.countDocuments(filter)
        ]);

        return res.status(200).json({
            success: true,
            count: reports.length,
            totalReports,
            currentPage: page,
            totalPages: Math.ceil(totalReports / limit),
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


// UPDATE PROVIDER REPORT STATUS
const updateProviderReportStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status, adminNote } = req.body;

        // Validate admin account
        const adminId = req.user?.id || req.user?._id;

        if (!mongoose.isValidObjectId(adminId)) {
            return res.status(401).json({
                success: false,
                message: "Invalid admin account."
            });
        }

        // Validate report ID
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid report ID."
            });
        }

        // Admin can move a report to these statuses
        const allowedStatuses = [
            "under_review",
            "resolved",
            "dismissed"
        ];

        if (
            typeof status !== "string" ||
            !allowedStatuses.includes(status)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid report status."
            });
        }

        // Validate admin note
        if (
            adminNote !== undefined &&
            adminNote !== null &&
            typeof adminNote !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid admin note."
            });
        }

        const note =
            typeof adminNote === "string"
                ? adminNote.trim()
                : "";

        if (note.length > 1000) {
            return res.status(400).json({
                success: false,
                message: "Admin note cannot exceed 1000 characters."
            });
        }

        // Find report
        const existingReport = await ProviderReport.findById(id);

        if (!existingReport) {
            return res.status(404).json({
                success: false,
                message: "Provider report not found."
            });
        }

        // Update report status
        const report = await ProviderReport.findByIdAndUpdate(
            id,
            {
                $set: {
                    status,
                    adminNote: note,
                    reviewedBy: adminId,
                    reviewedAt: new Date()
                }
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!report) {
            return res.status(404).json({
                success: false,
                message: "Provider report not found."
            });
        }

        // Automatic suspension information
        let autoSuspended = false;
        let resolvedReportCount = 0;
        let reportThreshold = DEFAULT_REPORT_THRESHOLD;

        // Automatic suspension is checked only for resolved reports
        if (status === "resolved") {

            // Get system settings
            const settings = await SystemSetting.findOne({
                settingKey: "global"
            }).select("providerReportThreshold").lean();

            const configuredThreshold =
                Number(settings?.providerReportThreshold);

            // Validate configured threshold
            if (
                Number.isInteger(configuredThreshold) &&
                configuredThreshold > 0
            ) {
                reportThreshold = configuredThreshold;
            }

            // Count admin-confirmed reports
            resolvedReportCount =
                await ProviderReport.countDocuments({
                    provider: report.provider,
                    status: "resolved"
                });

            // Check whether the threshold has been reached
            if (resolvedReportCount >= reportThreshold) {

                const reportSuspensionReason =
                    "Automatically suspended after reaching the confirmed customer report threshold.";

                // Suspend only providers who are not already
                // administratively suspended or blocked.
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
                            suspensionReason: reportSuspensionReason,
                            suspendedAt: new Date(),
                            suspendedBy: adminId
                        }
                    }
                );

                autoSuspended =
                    suspensionResult.modifiedCount > 0;
            }
        }

        // Return updated report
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


// GET PROVIDER REPORT STATISTICS
const getProviderReportStatistics = async (req, res) => {
    try {
        const [
            totalReports,
            pendingReports,
            underReviewReports,
            resolvedReports,
            dismissedReports,
            suspendedProviders,
            topReportedProviders
        ] = await Promise.all([

            // Total reports
            ProviderReport.countDocuments(),

            // Pending reports
            ProviderReport.countDocuments({
                status: "pending"
            }),

            // Under review reports
            ProviderReport.countDocuments({
                status: "under_review"
            }),

            // Resolved reports
            ProviderReport.countDocuments({
                status: "resolved"
            }),

            // Dismissed reports
            ProviderReport.countDocuments({
                status: "dismissed"
            }),

            // Providers suspended due to report threshold
            Provider.countDocuments({
                adminAccessStatus: "suspended",
                suspensionReason: {
                    $regex: "confirmed customer report threshold",
                    $options: "i"
                }
            }),

            // Top reported providers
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
                        resolvedReports: -1,
                        _id: 1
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
                        preserveNullAndEmptyArrays: false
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


// EXPORT CONTROLLERS
module.exports = {
    getAllProviderReports,
    updateProviderReportStatus,
    getProviderReportStatistics
};
