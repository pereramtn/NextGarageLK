
const Provider = require("../models/Provider");

// Escape special characters in user-supplied search text
const escapeRegex = (value) => {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

// Search nearby providers
const searchNearbyProviders = async (req, res) => {
    try {
        const {
            longitude,
            latitude,
            maxDistanceKm = 50,
            sort = "nearest",
            vehicleType,
            serviceCategory,
            page = 1,
            limit = 10
        } = req.query;

        // Validate coordinates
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
            lng < -180 || lng > 180 ||
            lat < -90 || lat > 90
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid geographic coordinates."
            });
        }

        const distance = Number(maxDistanceKm);
        const pageNumber = Number(page);
        const pageSize = Number(limit);

        if (
            !Number.isFinite(distance) ||
            distance <= 0 ||
            distance > 500 ||
            !Number.isInteger(pageNumber) ||
            pageNumber < 1 ||
            !Number.isInteger(pageSize) ||
            pageSize < 1 ||
            pageSize > 50
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid distance or pagination values."
            });
        }

        if (!["nearest", "topRated", "az"].includes(sort)) {
            return res.status(400).json({
                success: false,
                message: "Invalid sort option. Use nearest, topRated or az."
            });
        }

        const providerFilter = {
            isPhoneVerified: true,
            verificationStatus: "approved",
            documentStatus: "approved",
            isVerified: true,
            isActive: true,
            adminAccessStatus: "allowed",
            isBlocked: false
        };

        if (vehicleType) {
            providerFilter.vehicleTypes = {
                $regex: escapeRegex(vehicleType),
                $options: "i"
            };
        }

        const serviceMatch = {
            isAvailable: true
        };

        if (serviceCategory) {
            serviceMatch.category = {
                $regex: escapeRegex(serviceCategory),
                $options: "i"
            };
        }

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

            {
                $lookup: {
                    from: "services",
                    let: { providerId: "$_id" },
                    pipeline: [
                        {
                            $match: {
                                $expr: {
                                    $eq: ["$provider", "$$providerId"]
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

            {
                $match: {
                    "services.0": { $exists: true }
                }
            },

            {
                $project: {
                    name: 1,
                    businessName: 1,
                    businessAddress: 1,
                    location: 1,
                    vehicleTypes: 1,
                    averageRating: 1,
                    totalReviews: 1,
                    services: 1,
                    distanceKm: {
                        $round: [
                            { $divide: ["$distanceMeters", 1000] },
                            2
                        ]
                    }
                }
            }
        ];

        // Sorting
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
                    distanceKm: 1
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

        // Pagination and total result count
        pipeline.push({
            $facet: {
                providers: [
                    { $skip: (pageNumber - 1) * pageSize },
                    { $limit: pageSize }
                ],
                metadata: [
                    { $count: "total" }
                ]
            }
        });

        const result = await Provider.aggregate(pipeline);

        const providers = result[0]?.providers || [];
        const total = result[0]?.metadata[0]?.total || 0;

        res.status(200).json({
            success: true,
            message: "Nearby providers retrieved successfully.",
            filters: {
                maxDistanceKm: distance,
                sort,
                vehicleType: vehicleType || null,
                serviceCategory: serviceCategory || null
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
        console.error("Customer provider search error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to search nearby providers.",
            error: error.message
        });
    }
};

module.exports = {
    searchNearbyProviders
};
