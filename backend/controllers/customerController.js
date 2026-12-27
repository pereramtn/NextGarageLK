
const Provider = require("../models/Provider");

// ESCAPE REGEX
const escapeRegex = (value) => {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

// VALIDATE OPTIONAL QUERY STRING
const validateOptionalString = (value, fieldName, maxLength) => {
    if (value === undefined) {
        return {
            valid: true,
            value: null
        };
    }

    if (
        typeof value !== "string" ||
        !value.trim() ||
        value.trim().length > maxLength
    ) {
        return {
            valid: false,
            message: `Invalid ${fieldName}.`
        };
    }

    return {
        valid: true,
        value: value.trim()
    };
};

// SEARCH NEARBY PROVIDERS
const searchNearbyProviders = async (req, res) => {
    try {
        const {
            longitude,
            latitude,
            maxDistanceKm = "10",
            sort = "nearest",
            vehicleType,
            serviceCategory,
            page = "1",
            limit = "10"
        } = req.query;

        // 1. VALIDATE COORDINATES
        if (
            typeof longitude !== "string" ||
            typeof latitude !== "string" ||
            !longitude.trim() ||
            !latitude.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid longitude and latitude are required."
            });
        }

        const lng = Number(longitude);
        const lat = Number(latitude);

        if (
            !Number.isFinite(lng) ||
            !Number.isFinite(lat) ||
            lng < -180 ||
            lng > 180 ||
            lat < -90 ||
            lat > 90
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid geographic coordinates."
            });
        }

        // 2. VALIDATE DISTANCE (MAXIMUM 10 KM)
        if (typeof maxDistanceKm !== "string") {
            return res.status(400).json({
                success: false,
                message: "Invalid maximum distance."
            });
        }

        const distance = Number(maxDistanceKm);

        if (
            !Number.isFinite(distance) ||
            distance <= 0 ||
            distance > 10
        ) {
            return res.status(400).json({
                success: false,
                message: "Maximum distance must be between 0 and 10 km."
            });
        }

        // 3. VALIDATE PAGINATION
        if (
            typeof page !== "string" ||
            typeof limit !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid pagination values."
            });
        }

        const pageNumber = Number(page);
        const pageSize = Number(limit);

        if (
            !Number.isSafeInteger(pageNumber) ||
            pageNumber < 1 ||
            !Number.isSafeInteger(pageSize) ||
            pageSize < 1 ||
            pageSize > 50 ||
            !Number.isSafeInteger((pageNumber - 1) * pageSize)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid pagination values."
            });
        }

        // 4. VALIDATE SORTING
        if (
            typeof sort !== "string" ||
            !["nearest", "topRated", "az"].includes(sort)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid sort option."
            });
        }

        // 5. VALIDATE OPTIONAL FILTERS
        const vehicleValidation = validateOptionalString(
            vehicleType,
            "vehicle type",
            50
        );

        const categoryValidation = validateOptionalString(
            serviceCategory,
            "service category",
            100
        );

        if (!vehicleValidation.valid) {
            return res.status(400).json({
                success: false,
                message: vehicleValidation.message
            });
        }

        if (!categoryValidation.valid) {
            return res.status(400).json({
                success: false,
                message: categoryValidation.message
            });
        }

        const safeVehicleType = vehicleValidation.value;
        const safeServiceCategory = categoryValidation.value;

        // 6. PROVIDER ELIGIBILITY FILTER
        // No OTP requirement.
        // No customer wallet requirement.
        // Provider must be approved and online.

        const providerFilter = {
  verificationStatus: "approved",
  documentStatus: "approved",
  isVerified: true,
  isActive: true,
  adminAccessStatus: "allowed",
  isBlocked: { $ne: true },
  commissionSuspended: { $ne: true }
};

        // 7. OPTIONAL VEHICLE TYPE FILTER
        if (safeVehicleType) {
            providerFilter.vehicleTypes = {
                $regex: escapeRegex(safeVehicleType),
                $options: "i"
            };
        }

        // 8. AVAILABLE SERVICE FILTER
        const serviceMatch = {
            isAvailable: true
        };

        if (safeServiceCategory) {
            serviceMatch.category = {
                $regex: escapeRegex(safeServiceCategory),
                $options: "i"
            };
        }

        // 9. AGGREGATION PIPELINE
        const pipeline = [
            {
                $geoNear: {
                    near: {
                        type: "Point",
                        coordinates: [lng, lat]
                    },
                    key: "location",
                    distanceField: "distanceMeters",
                    maxDistance: distance * 1000,
                    spherical: true,
                    query: providerFilter
                }
            },

            // Get available services belonging to each provider
            {
                $lookup: {
                    from: "services",
                    let: {
                        providerId: "$_id"
                    },
                    pipeline: [
                        {
                            $match: {
                                $expr: {
                                    $eq: [
                                        "$provider",
                                        "$$providerId"
                                    ]
                                },
                                ...serviceMatch
                            }
                        },
                        {
                            $project: {
                                serviceName: 1,
                                category: 1,
                                description: 1,
                                basePrice: 1,
                                priceType: 1,
                                vehicleTypes: 1,
                                isAvailable: 1
                            }
                        }
                    ],
                    as: "services"
                }
            },

            // Only providers with available services
            {
                $match: {
                    "services.0": {
                        $exists: true
                    }
                }
            },

            // Return customer-safe provider information
            {
                $project: {
                    name: 1,
                    businessName: 1,
                    businessAddress: 1,
                    businessDescription: 1,
                    location: 1,
                    vehicleTypes: 1,
                    profileImage: 1,
                    garageImages: 1,
                    averageRating: 1,
                    totalReviews: 1,
                    services: 1,

                    distanceKm: {
                        $round: [
                            {
                                $divide: [
                                    "$distanceMeters",
                                    1000
                                ]
                            },
                            2
                        ]
                    }
                }
            }
        ];

        // 10. SORTING
        if (sort === "nearest") {
            pipeline.push({
                $sort: {
                    distanceKm: 1,
                    _id: 1
                }
            });
        } else if (sort === "topRated") {
            pipeline.push({
                $sort: {
                    averageRating: -1,
                    totalReviews: -1,
                    distanceKm: 1,
                    _id: 1
                }
            });
        } else if (sort === "az") {
            pipeline.push({
                $sort: {
                    businessName: 1,
                    _id: 1
                }
            });
        }

        // 11. PAGINATION AND TOTAL COUNT
        pipeline.push({
            $facet: {
                providers: [
                    {
                        $skip: (pageNumber - 1) * pageSize
                    },
                    {
                        $limit: pageSize
                    }
                ],
                metadata: [
                    {
                        $count: "total"
                    }
                ]
            }
        });

        // 12. EXECUTE QUERY
        const result = await Provider.aggregate(pipeline);

        const providers = result[0]?.providers || [];
        const total = result[0]?.metadata[0]?.total || 0;

        // 13. RESPONSE
        return res.status(200).json({
            success: true,
            message: "Nearby providers retrieved successfully.",

            filters: {
                maxDistanceKm: distance,
                sort,
                vehicleType: safeVehicleType,
                serviceCategory: safeServiceCategory
            },

            pagination: {
                page: pageNumber,
                limit: pageSize,
                total,
                totalPages: Math.ceil(total / pageSize)
            },

            providers
        });

    } catch (error) {
        console.error(
            "Customer provider search error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Unable to search nearby providers."
        });
    }
};

// EXPORT CONTROLLER
module.exports = {
    searchNearbyProviders
};
