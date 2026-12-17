
const Provider = require("../models/Provider");

// =====================================
// CHANGE PROVIDER AVAILABILITY
// =====================================

exports.updateAvailability = async (req, res) => {
    try {
        const { isActive } = req.body;

        if (typeof isActive !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "isActive must be true or false."
            });
        }

        const provider = await Provider.findById(req.user.id);

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider not found."
            });
        }

        // Permanent block check
        if (provider.isBlocked) {
            return res.status(403).json({
                success: false,
                message: "Your account has been blocked by admin."
            });
        }

        // Admin suspension check
        if (provider.adminAccessStatus === "suspended") {
            return res.status(403).json({
                success: false,
                message: "Your account has been temporarily suspended by admin.",
                reason: provider.suspensionReason
            });
        }

        // Verification check
        if (
            isActive &&
            (
                !provider.isPhoneVerified ||
                !provider.isVerified ||
                provider.verificationStatus !== "approved" ||
                provider.documentStatus !== "approved"
            )
        ) {
            return res.status(403).json({
                success: false,
                message: "Your account must be fully verified and approved before becoming active."
            });
        }

        // Update availability
        provider.isActive = isActive;

        await provider.save();

        res.status(200).json({
            success: true,
            message: isActive
                ? "You are now ACTIVE and ready to receive bookings."
                : "You are now INACTIVE and will not receive new bookings.",

            isActive: provider.isActive,
            adminAccessStatus: provider.adminAccessStatus
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};


// =====================================
// GET PROVIDER STATUS
// =====================================

exports.getProviderStatus = async (req, res) => {
    try {
        const provider = await Provider.findById(req.user.id)
            .select(
                "name businessName isActive adminAccessStatus isBlocked isVerified verificationStatus documentStatus suspensionReason"
            );

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider not found."
            });
        }

        res.status(200).json({
            success: true,
            provider
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};
