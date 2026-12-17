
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

module.exports = {
    getProviderProfile,
    updateProviderProfile,
    updateProviderLocation
};
