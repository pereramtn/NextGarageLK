
const Provider = require("../models/Provider");

// GET PENDING PROVIDERS

exports.getPendingProviders = async (req, res) => {
    try {
        const providers = await Provider.find({
            verificationStatus: "pending",
            documentStatus: "submitted",
            isPhoneVerified: true,
            isBlocked: false
        })
        .select("-password")
        .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: providers.length,
            providers
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};


// APPROVE PROVIDER

exports.approveProvider = async (req, res) => {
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
                message: "Blocked providers cannot be approved."
            });
        }

        if (
            !provider.isPhoneVerified ||
            provider.documentStatus !== "submitted" ||
            !provider.documents?.nicFront ||
            !provider.documents?.nicBack ||
            !provider.documents?.garagePhoto
        ) {
            return res.status(400).json({
                success: false,
                message: "Phone verification and required documents must be completed."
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

        if (!reason || !reason.trim()) {
            return res.status(400).json({
                success: false,
                message: "Rejection reason is required."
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

        if (!reason || !reason.trim()) {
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
