
const Provider = require("../models/Provider");
const SystemSetting = require("../models/SystemSetting");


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
            maxDistanceKm = "50",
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


        // 2. VALIDATE MAXIMUM DISTANCE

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
            distance > 500
        ) {
            return res.status(400).json({
                success: false,
                message: "Maximum distance must be between 0 and 500 km."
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
                message: "Invalid distance or pagination values."
            });
        }


        // 4. VALIDATE SORTING

        if (
            typeof sort !== "string" ||
            !["nearest", "topRated", "az"].includes(sort)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid sort option. Use nearest, topRated or az."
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


        // 6. GET GLOBAL WALLET SETTINGS

        const settings = await SystemSetting.findOne({
            settingKey: "global"
        })
            .select("minimumWalletBalance")
            .lean();

        if (!settings) {
            return res.status(500).json({
                success: false,
                message: "Wallet settings have not been initialized. Please contact the administrator."
            });
        }

        const minimumWalletBalance =
            Number(settings.minimumWalletBalance);

        if (
            !Number.isFinite(minimumWalletBalance) ||
            minimumWalletBalance < 0
        ) {
            return res.status(500).json({
                success: false,
                message: "Invalid wallet settings configuration."
            });
        }


        // 7. PROVIDER ELIGIBILITY FILTER

        // OPTION B:
        // Provider must be manually online AND
        // wallet balance must meet the minimum requirement.
        //
        // Wallet eligibility does NOT change isActive.

        const providerFilter = {
            isPhoneVerified: true,
            verificationStatus: "approved",
            documentStatus: "approved",
            isVerified: true,
            isActive: true,
            adminAccessStatus: "allowed",
            isBlocked: false,

            walletBalance: {
                $gte: minimumWalletBalance
            }
        };


        // 8. VEHICLE TYPE FILTER

        if (safeVehicleType) {
            providerFilter.vehicleTypes = {
                $regex: escapeRegex(safeVehicleType),
                $options: "i"
            };
        }


        // 9. AVAILABLE SERVICE FILTER

        const serviceMatch = {
            isAvailable: true
        };

        if (safeServiceCategory) {
            serviceMatch.category = {
                $regex: escapeRegex(safeServiceCategory),
                $options: "i"
            };
        }


        // 10. AGGREGATION PIPELINE

        const pipeline = [

            // Find providers within selected distance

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


            // Get provider's available services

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


            // Exclude providers without available services

            {
                $match: {
                    "services.0": {
                        $exists: true
                    }
                }
            },


            // Customer-safe provider fields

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


        // 11. SORTING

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


        // 12. PAGINATION AND TOTAL COUNT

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


        // 13. EXECUTE QUERY

        const result = await Provider.aggregate(pipeline);

        const providers = result[0]?.providers || [];

        const total = result[0]?.metadata[0]?.total || 0;


        // 14. RESPONSE

        return res.status(200).json({
            success: true,

            message: "Nearby providers retrieved successfully.",

            filters: {
                maxDistanceKm: distance,
                sort,
                vehicleType: safeVehicleType,
                serviceCategory: safeServiceCategory
            },

            walletRequirement: {
                minimumBalance: minimumWalletBalance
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
