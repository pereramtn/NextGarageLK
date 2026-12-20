
const Provider = require("../models/Provider");

// Get provider profile
const getProviderProfile = async (req, res) => {
    try {
        const provider = await Provider.findById(req.user.id)
    .select(
        "-password -documents -walletBalance -totalCommissionPaid -totalWalletTopUps"
    );

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider not found."
            });
        }
        const profileFields = [
    Boolean(provider.name),
    Boolean(provider.email),
    Boolean(provider.businessName),
    Boolean(provider.businessAddress),
    Boolean(provider.businessDescription?.trim()),
    Array.isArray(provider.vehicleTypes) &&
        provider.vehicleTypes.length > 0,
    Array.isArray(provider.location?.coordinates) &&
        provider.location.coordinates.length === 2,
    Boolean(provider.profileImage),
    Array.isArray(provider.garageImages) &&
        provider.garageImages.length > 0
];

        const completedFields = profileFields.filter(Boolean).length;

        const profileCompletion = {
            completedFields,
            totalFields: profileFields.length,
            percentage: Math.round(
                (completedFields / profileFields.length) * 100
            )
        };

        return res.status(200).json({
            success: true,
            provider,
            profileCompletion
        });

    } catch (error) {
        console.error("Get provider profile error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve provider profile."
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
                message: "Provider not found."
            });
        }

        if (
            provider.isBlocked ||
            provider.adminAccessStatus === "suspended"
        ) {
            return res.status(403).json({
                success: false,
                message: "Your provider account cannot be updated at this time."
            });
        }

        const {
            name,
            email,
            businessName,
            businessAddress,
            businessDescription,
            vehicleTypes
        } = req.body;

        // Validate required text fields
        const requiredFields = {
            name,
            businessName,
            businessAddress
        };

        for (const [field, value] of Object.entries(requiredFields)) {
            if (
                value !== undefined &&
                (typeof value !== "string" || !value.trim())
            ) {
                return res.status(400).json({
                    success: false,
                    message: `${field} cannot be empty.`
                });
            }
        }

        // Validate email
        if (email !== undefined) {
            if (typeof email !== "string" || !email.trim()) {
                return res.status(400).json({
                    success: false,
                    message: "Email cannot be empty."
                });
            }

            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

            if (!emailRegex.test(email.trim())) {
                return res.status(400).json({
                    success: false,
                    message: "Please provide a valid email address."
                });
            }
        }

        // Validate business description
        if (businessDescription !== undefined) {
            if (typeof businessDescription !== "string") {
                return res.status(400).json({
                    success: false,
                    message: "Business description must be text."
                });
            }

            if (businessDescription.trim().length > 1000) {
                return res.status(400).json({
                    success: false,
                    message: "Business description cannot exceed 1000 characters."
                });
            }
        }

        // Validate vehicle types
        if (vehicleTypes !== undefined) {
            if (!Array.isArray(vehicleTypes)) {
                return res.status(400).json({
                    success: false,
                    message: "vehicleTypes must be an array."
                });
            }

            if (
                vehicleTypes.some(
                    type => typeof type !== "string" || !type.trim()
                )
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Each vehicle type must be a non-empty string."
                });
            }

            provider.vehicleTypes = [
                ...new Set(
                    vehicleTypes.map(type => type.trim())
                )
            ];
        }

        // Update profile fields
        if (name !== undefined) {
            provider.name = name.trim();
        }

        if (email !== undefined) {
            provider.email = email.trim().toLowerCase();
        }

        if (businessName !== undefined) {
            provider.businessName = businessName.trim();
        }

        if (businessAddress !== undefined) {
            provider.businessAddress = businessAddress.trim();
        }

        if (businessDescription !== undefined) {
            provider.businessDescription = businessDescription.trim();
        }

        await provider.save();

        return res.status(200).json({
            success: true,
            message: "Provider profile updated successfully.",
            provider: {
                id: provider._id,
                name: provider.name,
                phone: provider.phone,
                email: provider.email,
                businessName: provider.businessName,
                businessAddress: provider.businessAddress,
                businessDescription: provider.businessDescription,
                vehicleTypes: provider.vehicleTypes
            }
        });

    } catch (error) {
        console.error("Update provider profile error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "This email address is already in use."
            });
        }

        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }

        return res.status(500).json({
            success: false,
            message: "Failed to update provider profile."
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

        if (
            lng < -180 ||
            lng > 180 ||
            lat < -90 ||
            lat > 90
        ) {
            return res.status(400).json({
                success: false,
                message: "Coordinates are outside the valid range."
            });
        }

        const provider = await Provider.findById(req.user.id);

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider not found."
            });
        }

        if (
            provider.isBlocked ||
            provider.adminAccessStatus === "suspended"
        ) {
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

        return res.status(200).json({
            success: true,
            message: "Garage location updated successfully.",
            location: provider.location
        });

    } catch (error) {
        console.error("Update provider location error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update garage location."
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

        if (isActive === true) {

            // Blocked or suspended accounts cannot go online.
            if (
                provider.isBlocked ||
                provider.adminAccessStatus !== "allowed"
            ) {
                return res.status(403).json({
                    success: false,
                    message: "Your account is blocked or suspended."
                });
            }

            // Admin approval and document approval are required.
            // Phone OTP verification is NOT required.
            if (
                provider.verificationStatus !== "approved" ||
                provider.documentStatus !== "approved" ||
                !provider.isVerified
            ) {
                return res.status(403).json({
                    success: false,
                    message: "Your provider account must be approved before going online."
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
