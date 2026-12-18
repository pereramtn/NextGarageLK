
const Provider = require("../models/Provider");

// Get provider profile
const getProviderProfile = async (req, res) => {
    try {
        const provider = await Provider.findById(req.user.id)
            .select("-password -documents");

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider not found"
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

// Update provider and garage profile
const updateProviderProfile = async (req, res) => {
    try {
        const provider = await Provider.findById(req.user.id);

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider not found"
            });
        }

        if (provider.isBlocked ||
            provider.adminAccessStatus === "suspended") {
            return res.status(403).json({
                success: false,
                message: "Your provider account cannot be updated at this time."
            });
        }

        const allowedFields = [
            "name",
            "email",
            "businessName",
            "businessAddress"
        ];

        allowedFields.forEach((field) => {
            if (req.body[field] !== undefined) {
                provider[field] = req.body[field];
            }
        });

        if (req.body.vehicleTypes !== undefined) {
            if (!Array.isArray(req.body.vehicleTypes)) {
                return res.status(400).json({
                    success: false,
                    message: "vehicleTypes must be an array."
                });
            }

            provider.vehicleTypes = [
                ...new Set(
                    req.body.vehicleTypes
                        .map(type => String(type).trim())
                        .filter(Boolean)
                )
            ];
        }

        await provider.save();

        res.status(200).json({
            success: true,
            message: "Provider profile updated successfully.",
            provider: {
                id: provider._id,
                name: provider.name,
                email: provider.email,
                businessName: provider.businessName,
                businessAddress: provider.businessAddress,
                vehicleTypes: provider.vehicleTypes
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// Update garage location
const updateProviderLocation = async (req, res) => {
    try {
        const { longitude, latitude } = req.body;

        if (
            longitude === undefined ||
            latitude === undefined ||
            !Number.isFinite(Number(longitude)) ||
            !Number.isFinite(Number(latitude))
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid longitude and latitude are required."
            });
        }

        const lng = Number(longitude);
        const lat = Number(latitude);

        if (lng < -180 || lng > 180 || lat < -90 || lat > 90) {
            return res.status(400).json({
                success: false,
                message: "Coordinates are outside the valid range."
            });
        }

        const provider = await Provider.findById(req.user.id);

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider not found"
            });
        }

        if (provider.isBlocked ||
            provider.adminAccessStatus === "suspended") {
            return res.status(403).json({
                success: false,
                message: "Your provider account cannot be updated at this time."
            });
        }

        // GeoJSON coordinates must be [longitude, latitude]
        provider.location = {
            type: "Point",
            coordinates: [lng, lat]
        };

        await provider.save();

        res.status(200).json({
            success: true,
            message: "Garage location updated successfully.",
            location: provider.location
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};


// Update provider availability (Online / Offline)
const updateProviderAvailability = async (req, res) => {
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

        // Prevent restricted providers from going online
        if (isActive === true) {
            if (
                provider.isBlocked ||
                provider.adminAccessStatus !== "allowed"
            ) {
                return res.status(403).json({
                    success: false,
                    message: "Your account is blocked or suspended."
                });
            }

            if (
                !provider.isPhoneVerified ||
                provider.verificationStatus !== "approved" ||
                provider.documentStatus !== "approved" ||
                !provider.isVerified
            ) {
                return res.status(403).json({
                    success: false,
                    message: "Your provider account must be fully verified before going online."
                });
            }
        }

        provider.isActive = isActive;

        await provider.save();

        return res.status(200).json({
            success: true,
            message: isActive
                ? "You are now online and available for bookings."
                : "You are now offline and unavailable for new bookings.",
            availability: {
                isActive: provider.isActive,
                status: provider.isActive ? "online" : "offline"
            }
        });

    } catch (error) {
        console.error("Update provider availability error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update provider availability."
        });
    }
};


// Get provider availability
const getProviderAvailability = async (req, res) => {
    try {
        const provider = await Provider.findById(req.user.id)
            .select("isActive isBlocked adminAccessStatus verificationStatus");

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider not found."
            });
        }

        return res.status(200).json({
            success: true,
            availability: {
                isActive: provider.isActive,
                status: provider.isActive ? "online" : "offline",
                isBlocked: provider.isBlocked,
                adminAccessStatus: provider.adminAccessStatus,
                verificationStatus: provider.verificationStatus
            }
        });

    } catch (error) {
        console.error("Get provider availability error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve provider availability."
        });
    }
};


module.exports = {
    getProviderProfile,
    updateProviderProfile,
    updateProviderLocation,
    updateProviderAvailability,
    getProviderAvailability
};
