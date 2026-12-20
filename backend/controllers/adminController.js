
const Provider = require("../models/Provider");
const mongoose = require("mongoose");
const fs = require("fs");
const path = require("path");

// GET PENDING PROVIDERS


exports.getPendingProviders = async (req, res) => {
    try {
        const providers = await Provider.find({
            verificationStatus: "pending",
            documentStatus: "submitted",
            isBlocked: false
        })
            .select("-password +documents")
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: providers.length,
            providers
        });

    } catch (error) {
        console.error("Get Pending Providers Error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to retrieve pending providers."
        });
    }
};


// APPROVE PROVIDER

exports.approveProvider = async (req, res) => {
    try {
        const provider = await Provider.findById(req.params.id)
    .select("+documents");

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider not found."
            });
        }

        if (provider.isBlocked) {
            return res.status(403).json({
                success: false,
                message: "Blocked providers cannot be approved."
            });
        }

        if (
    provider.documentStatus !== "submitted" ||
    !provider.documents?.nicFront ||
    !provider.documents?.nicBack ||
    !provider.documents?.businessDocument ||
    !Array.isArray(provider.garageImages) ||
    provider.garageImages.length < 1
) {
    return res.status(400).json({
        success: false,
        message: "NIC front, NIC back, business registration document and at least one garage photo are required."
    });
}

        provider.verificationStatus = "approved";
        provider.documentStatus = "approved";
        provider.isVerified = true;
        provider.isActive = false;
        provider.rejectionReason = "";
        provider.approvedBy = req.user.id;
        provider.approvedAt = new Date();

        await provider.save();

        res.status(200).json({
            success: true,
            message: "Provider approved successfully.",
            provider: {
                id: provider._id,
                name: provider.name,
                businessName: provider.businessName,
                isVerified: provider.isVerified,
                verificationStatus: provider.verificationStatus,
                isActive: provider.isActive
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};


// REJECT PROVIDER

exports.rejectProvider = async (req, res) => {
    try {
        const { reason } = req.body;

        if (
    typeof reason !== "string" ||
    !reason.trim() ||
    reason.trim().length > 500
) {
            return res.status(400).json({
                success: false,
                message: "Rejection reason is required and must be between 1 and 500 characters."
            });
        }

        const provider = await Provider.findById(req.params.id);

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider not found."
            });
        }

        provider.verificationStatus = "rejected";
        provider.documentStatus = "rejected";
        provider.isVerified = false;
        provider.isActive = false;
        provider.rejectionReason = reason.trim();

        await provider.save();

        res.status(200).json({
            success: true,
            message: "Provider application rejected.",
            rejectionReason: provider.rejectionReason
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};





// TEMPORARILY SUSPEND PROVIDER

exports.suspendProvider = async (req, res) => {
    try {
        const { reason } = req.body;

        if (
    typeof reason !== "string" ||
    !reason.trim() ||
    reason.trim().length > 500
) {
            return res.status(400).json({
                success: false,
                message: "Suspension reason is required."
            });
        }

        const provider = await Provider.findById(req.params.id);

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider not found."
            });
        }

        if (provider.isBlocked) {
            return res.status(403).json({
                success: false,
                message: "This provider is permanently blocked."
            });
        }

        provider.adminAccessStatus = "suspended";

        // Force provider inactive
        provider.isActive = false;

        provider.suspensionReason = reason.trim();
        provider.suspendedAt = new Date();
        provider.suspendedBy = req.user.id;

        await provider.save();

        res.status(200).json({
            success: true,
            message: "Provider temporarily suspended successfully.",

            provider: {
                id: provider._id,
                name: provider.name,
                adminAccessStatus: provider.adminAccessStatus,
                isActive: provider.isActive,
                suspensionReason: provider.suspensionReason,
                suspendedAt: provider.suspendedAt
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};


// RESTORE PROVIDER ACCESS

exports.restoreProvider = async (req, res) => {
    try {
        const provider = await Provider.findById(req.params.id);

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider not found."
            });
        }

        if (provider.isBlocked) {
            return res.status(403).json({
                success: false,
                message: "Permanently blocked provider cannot be restored."
            });
        }

        if (
            provider.verificationStatus !== "approved" ||
            !provider.isVerified ||
            !provider.isPhoneVerified ||
            provider.documentStatus !== "approved"
        ) {
            return res.status(403).json({
                success: false,
                message: "Provider verification must be approved first."
            });
        }

        provider.adminAccessStatus = "allowed";

        provider.suspensionReason = "";
        provider.suspendedAt = null;
        provider.suspendedBy = null;

        // Provider must manually activate again
        provider.isActive = false;

        await provider.save();

        res.status(200).json({
            success: true,
            message: "Provider access restored. Provider can now activate their account.",
            provider: {
                id: provider._id,
                adminAccessStatus: provider.adminAccessStatus,
                isActive: provider.isActive
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};



// GET ALL PROVIDERS WITH SEARCH & FILTER
exports.getAllProviders = async (req, res) => {
    try {
        const {
            search,
            verificationStatus,
            adminAccessStatus,
            isActive
        } = req.query;

        const filter = {};

        // Search by name, phone, or business name
        if (search && search.trim()) {
            const searchRegex = new RegExp(
                search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
                "i"
            );

            filter.$or = [
                { name: searchRegex },
                { phone: searchRegex },
                { businessName: searchRegex }
            ];
        }

        // Filter by verification status
        if (
            verificationStatus &&
            ["pending", "approved", "rejected"].includes(verificationStatus)
        ) {
            filter.verificationStatus = verificationStatus;
        }

        // Filter by admin access
        if (
            adminAccessStatus &&
            ["allowed", "suspended"].includes(adminAccessStatus)
        ) {
            filter.adminAccessStatus = adminAccessStatus;
        }

        // Filter by active status
        if (isActive === "true" || isActive === "false") {
            filter.isActive = isActive === "true";
        }

        const providers = await Provider.find(filter)
            .select("-password")
            .sort({ createdAt: -1 })
            .limit(200);

        return res.status(200).json({
            success: true,
            count: providers.length,
            providers
        });

    } catch (error) {
        console.error("Get all providers error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve providers."
        });
    }
};


// GET SINGLE PROVIDER DETAILS

exports.getProviderDetails = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid provider ID."
            });
        }

        const provider = await Provider.findById(id)
    .select(
        "-password +documents +walletBalance +totalCommissionPaid +totalWalletTopUps"
    );

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider not found."
            });
        }

        return res.status(200).json({
            success: true,
            provider
        });

    } catch (error) {
        console.error("Get provider details error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve provider details."
        });
    }
};



// BLOCK PROVIDER

exports.blockProvider = async (req, res) => {
    try {
        const { reason } = req.body;

        if (
            typeof reason !== "string" ||
            !reason.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Blocking reason is required."
            });
        }

        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid provider ID."
            });
        }

        const provider = await Provider.findById(req.params.id);

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider not found."
            });
        }

        if (provider.isBlocked) {
            return res.status(400).json({
                success: false,
                message: "Provider is already blocked."
            });
        }

        provider.isBlocked = true;
        provider.isActive = false;

        provider.adminAccessStatus = "suspended";
        provider.suspensionReason = reason.trim();
        provider.suspendedAt = new Date();
        provider.suspendedBy = req.user.id;

        await provider.save();

        return res.status(200).json({
            success: true,
            message: "Provider blocked successfully.",
            provider: {
                id: provider._id,
                name: provider.name,
                isBlocked: provider.isBlocked,
                isActive: provider.isActive,
                adminAccessStatus: provider.adminAccessStatus,
                suspensionReason: provider.suspensionReason,
                suspendedAt: provider.suspendedAt
            }
        });

    } catch (error) {
        console.error("Block provider error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to block provider."
        });
    }
};


// UNBLOCK PROVIDER

exports.unblockProvider = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid provider ID."
            });
        }

        const provider = await Provider.findById(req.params.id);

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider not found."
            });
        }

        if (!provider.isBlocked) {
            return res.status(400).json({
                success: false,
                message: "Provider is not blocked."
            });
        }

        provider.isBlocked = false;

        // Keep provider suspended until admin restores access
        provider.adminAccessStatus = "suspended";

        // Provider must not become active automatically
        provider.isActive = false;

        await provider.save();

        return res.status(200).json({
            success: true,
            message: "Provider unblocked successfully. Admin must restore access before the provider can activate again.",
            provider: {
                id: provider._id,
                name: provider.name,
                isBlocked: provider.isBlocked,
                isActive: provider.isActive,
                adminAccessStatus: provider.adminAccessStatus
            }
        });

    } catch (error) {
        console.error("Unblock provider error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to unblock provider."
        });
    }
};


// SECURE ADMIN-ONLY PROVIDER DOCUMENT VIEWER

exports.viewProviderDocument = async (req, res) => {
    try {
        const { id, documentType, index } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid provider ID."
            });
        }

        const allowedTypes = [
            "nicFront",
            "nicBack",
            "businessDocument",
            "garageImage"
        ];

        if (!allowedTypes.includes(documentType)) {
            return res.status(400).json({
                success: false,
                message: "Invalid document type."
            });
        }

        const provider = await Provider.findById(id)
            .select("+documents");

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider not found."
            });
        }

        let storedFile;

        if (documentType === "garageImage") {
            const imageIndex = Number(index);

            if (
                !Number.isInteger(imageIndex) ||
                imageIndex < 0 ||
                imageIndex >= provider.garageImages.length
            ) {
                return res.status(404).json({
                    success: false,
                    message: "Garage image not found."
                });
            }

            storedFile = provider.garageImages[imageIndex];
        } else {
            storedFile = provider.documents?.[documentType];
        }

        if (!storedFile) {
            return res.status(404).json({
                success: false,
                message: "Document not found."
            });
        }

        const filename = path.basename(storedFile);

        // Accept only UUID-based uploaded filenames.
        if (
            !/^[a-f0-9-]+\.(jpg|jpeg|png|pdf)$/i.test(filename)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid document filename."
            });
        }

        const uploadDirectory = path.resolve(
            __dirname,
            "..",
            "uploads"
        );

        const filePath = path.resolve(
            uploadDirectory,
            filename
        );

        if (path.dirname(filePath) !== uploadDirectory) {
            return res.status(403).json({
                success: false,
                message: "Access denied."
            });
        }

        if (!fs.existsSync(filePath)) {
            return res.status(404).json({
                success: false,
                message: "Document file does not exist."
            });
        }

        const extension = path.extname(filename).toLowerCase();

        const contentTypes = {
            ".jpg": "image/jpeg",
            ".jpeg": "image/jpeg",
            ".png": "image/png",
            ".pdf": "application/pdf"
        };

        res.setHeader(
            "Content-Type",
            contentTypes[extension]
        );

        res.setHeader(
            "Content-Disposition",
            `inline; filename="${filename}"`
        );

        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Cache-Control", "private, no-store");

        const stream = fs.createReadStream(filePath);

        stream.on("error", (error) => {
            console.error("Document stream error:", error);

            if (!res.headersSent) {
                res.status(500).json({
                    success: false,
                    message: "Unable to open document."
                });
            } else {
                res.destroy(error);
            }
        });

        stream.pipe(res);

    } catch (error) {
        console.error("View provider document error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to retrieve document."
        });
    }
};