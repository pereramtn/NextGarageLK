
const Provider = require("../models/Provider");

// =====================================
// SUBMIT BUSINESS DETAILS
// =====================================

exports.submitBusinessDetails = async (req, res) => {
    try {
        const {
            businessName,
            businessAddress,
            businessCity,
            businessDescription,
            longitude,
            latitude,
            vehicleTypes
        } = req.body;

        const provider = await Provider.findById(req.user.id);

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider not found."
            });
        }

        if (provider.isBlocked) {
            return res.status(403).json({
                success: false,
                message: "Your account has been blocked by admin."
            });
        }

        if (provider.adminAccessStatus === "suspended") {
            return res.status(403).json({
                success: false,
                message: "Your account has been suspended by admin."
            });
        }

        if (
            provider.verificationStatus === "approved" &&
            provider.isVerified
        ) {
            return res.status(403).json({
                success: false,
                message: "Your business details are already approved."
            });
        }

        // Prevent duplicate submission while pending
        if (
            provider.businessDetailsStatus === "submitted" &&
            provider.verificationStatus === "pending" &&
            provider.documentStatus === "submitted"
        ) {
            return res.status(409).json({
                success: false,
                message: "Your business details are already submitted and waiting for admin verification."
            });
        }

        // Validate business name
        if (
            typeof businessName !== "string" ||
            !businessName.trim() ||
            businessName.trim().length > 150
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid business name."
            });
        }

        // Validate business address
        if (
            typeof businessAddress !== "string" ||
            !businessAddress.trim() ||
            businessAddress.trim().length > 250
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid business address."
            });
        }

        // Validate business city
        if (
            typeof businessCity !== "string" ||
            !businessCity.trim() ||
            businessCity.trim().length > 100
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid business city."
            });
        }

        // Validate GPS coordinates
        const lng = Number(longitude);
        const lat = Number(latitude);

        if (
            longitude === undefined ||
            latitude === undefined ||
            longitude === "" ||
            latitude === "" ||
            !Number.isFinite(lng) ||
            !Number.isFinite(lat) ||
            lng < -180 ||
            lng > 180 ||
            lat < -90 ||
            lat > 90
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide valid GPS coordinates."
            });
        }

        // Validate uploaded files
        const files = req.files || {};

        const nicFront = files.nicFront?.[0];
        const nicBack = files.nicBack?.[0];
        const businessDocument = files.businessDocument?.[0];
        const garageImages = files.garageImages || [];

        if (
            !nicFront ||
            !nicBack ||
            !businessDocument ||
            garageImages.length === 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Please upload NIC front, NIC back, business registration document and at least one garage photo."
            });
        }

        // Validate vehicle types
        let parsedVehicleTypes = [];

        if (vehicleTypes !== undefined) {
            parsedVehicleTypes = vehicleTypes;

            if (typeof vehicleTypes === "string") {
                try {
                    parsedVehicleTypes = JSON.parse(vehicleTypes);
                } catch {
                    parsedVehicleTypes = vehicleTypes
                        .split(",")
                        .map((item) => item.trim())
                        .filter(Boolean);
                }
            }

            if (
                !Array.isArray(parsedVehicleTypes) ||
                parsedVehicleTypes.some(
                    (item) => typeof item !== "string"
                )
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Vehicle types must be a valid list."
                });
            }

            parsedVehicleTypes = [
                ...new Set(
                    parsedVehicleTypes
                        .map((item) => item.trim())
                        .filter(Boolean)
                )
            ];
        }

        const fileUrl = (file) => `/uploads/${file.filename}`;

        // Save business information
        provider.businessName = businessName.trim();
        provider.businessAddress = businessAddress.trim();
        provider.businessCity = businessCity.trim();

        provider.businessDescription =
            typeof businessDescription === "string"
                ? businessDescription.trim().slice(0, 1000)
                : "";

        // Save GPS location
        provider.location = {
            type: "Point",
            coordinates: [lng, lat]
        };

        // Save vehicle types
        provider.vehicleTypes = parsedVehicleTypes;

        // Save verification documents
        provider.documents = {
            nicFront: fileUrl(nicFront),
            nicBack: fileUrl(nicBack),
            businessDocument: fileUrl(businessDocument),
            garagePhoto: fileUrl(garageImages[0])
        };

        // Save garage photos
        provider.garageImages = garageImages.map(fileUrl);

        // Update submission status
        provider.businessDetailsStatus = "submitted";
        provider.documentStatus = "submitted";
        provider.verificationStatus = "pending";

        provider.isVerified = false;
        provider.isActive = false;
        provider.rejectionReason = "";

        await provider.save();

        return res.status(200).json({
            success: true,
            message: "Business details submitted successfully. Waiting for admin verification.",

            provider: {
                id: provider._id,
                name: provider.name,
                businessName: provider.businessName,
                businessAddress: provider.businessAddress,
                businessCity: provider.businessCity,
                businessDetailsStatus: provider.businessDetailsStatus,
                documentStatus: provider.documentStatus,
                verificationStatus: provider.verificationStatus,
                isVerified: provider.isVerified,
                isActive: provider.isActive
            }
        });

    } catch (error) {
        console.error("Submit business details error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to submit business details."
        });
    }
};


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

        if (provider.isBlocked) {
            return res.status(403).json({
                success: false,
                message: "Your account has been blocked by admin."
            });
        }

        if (provider.adminAccessStatus === "suspended") {
            return res.status(403).json({
                success: false,
                message: "Your account has been temporarily suspended by admin.",
                reason: provider.suspensionReason
            });
        }

        // Approval is required before becoming active
        if (
            isActive &&
            (
                !provider.isVerified ||
                provider.verificationStatus !== "approved" ||
                provider.documentStatus !== "approved"
            )
        ) {
            return res.status(403).json({
                success: false,
                message: "Your account must be approved by admin before becoming active."
            });
        }

        provider.isActive = isActive;

        await provider.save();

        return res.status(200).json({
            success: true,
            message: isActive
                ? "You are now ACTIVE and ready to receive bookings."
                : "You are now INACTIVE and will not receive new bookings.",
            isActive: provider.isActive,
            adminAccessStatus: provider.adminAccessStatus
        });

    } catch (error) {
        console.error("Update provider availability error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update provider availability."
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
                "name email phone businessName businessAddress businessCity businessDescription businessDetailsStatus vehicleTypes isActive adminAccessStatus isBlocked isVerified verificationStatus documentStatus suspensionReason rejectionReason averageRating totalReviews"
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
        console.error("Get provider status error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve provider status."
        });
    }
};
