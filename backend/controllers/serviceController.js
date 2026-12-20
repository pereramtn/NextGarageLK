
const mongoose = require("mongoose");

const Service = require("../models/Service");
const Provider = require("../models/Provider");


// CONSTANTS
const ALLOWED_PRICE_TYPES = [
    "fixed",
    "starting_from",
    "quote"
];


// CHECK WHETHER PROVIDER IS PERMITTED TO MANAGE SERVICES

const getEligibleProvider = async (providerId) => {
    if (!mongoose.isValidObjectId(providerId)) {
        return null;
    }

    return await Provider.findOne({
        _id: providerId,
        isBlocked: false,
        adminAccessStatus: "allowed",
        verificationStatus: "approved",
        documentStatus: "approved",
        isVerified: true
    }).select("_id");
};



// VALIDATE SERVICE TEXT FIELDS
const validateServiceText = ({
    serviceName,
    category,
    description
}) => {
    if (
        typeof serviceName !== "string" ||
        typeof category !== "string" ||
        !serviceName.trim() ||
        !category.trim()
    ) {
        return "Service name and category are required.";
    }

    if (
        serviceName.trim().length > 100 ||
        category.trim().length > 100
    ) {
        return "Service name or category exceeds the allowed length.";
    }

    if (
        description !== undefined &&
        (
            typeof description !== "string" ||
            description.length > 1000
        )
    ) {
        return "Description must be a string with a maximum of 1000 characters.";
    }

    return null;
};


// VALIDATE BASE PRICE
const validateBasePrice = (basePrice) => {
    if (
        typeof basePrice !== "number" ||
        !Number.isFinite(basePrice) ||
        basePrice < 0 ||
        basePrice > 100000000
    ) {
        return false;
    }

    return true;
};


// VALIDATE VEHICLE TYPES
const validateVehicleTypes = (vehicleTypes) => {
    if (!Array.isArray(vehicleTypes)) {
        return false;
    }

    if (vehicleTypes.length > 20) {
        return false;
    }

    return vehicleTypes.every(
        type =>
            typeof type === "string" &&
            type.trim().length > 0 &&
            type.trim().length <= 50
    );
};


// SAFE SERVICE RESPONSE FIELDS
const serviceResponseFields =
    "provider serviceName category description basePrice priceType vehicleTypes isAvailable createdAt updatedAt";


// ADD A NEW SERVICE
const addService = async (req, res) => {
    try {
        const provider = await getEligibleProvider(req.user.id);

        if (!provider) {
            return res.status(403).json({
                success: false,
                message: "Provider account is unavailable."
            });
        }

        const {
            serviceName,
            category,
            description,
            basePrice,
            priceType,
            vehicleTypes
        } = req.body;

        // Required field validation
        if (
            typeof serviceName !== "string" ||
            typeof category !== "string" ||
            !serviceName.trim() ||
            !category.trim() ||
            basePrice === undefined
        ) {
            return res.status(400).json({
                success: false,
                message: "Service name, category and base price are required."
            });
        }

        // Text validation
        const textError = validateServiceText({
            serviceName,
            category,
            description
        });

        if (textError) {
            return res.status(400).json({
                success: false,
                message: textError
            });
        }

        // Price validation
        if (!validateBasePrice(basePrice)) {
            return res.status(400).json({
                success: false,
                message: "Base price must be a valid non-negative number."
            });
        }

        // Price type validation
        if (
            priceType !== undefined &&
            !ALLOWED_PRICE_TYPES.includes(priceType)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid price type."
            });
        }

        // Vehicle type validation
        const normalizedVehicleTypes = vehicleTypes === undefined
            ? []
            : vehicleTypes;

        if (!validateVehicleTypes(normalizedVehicleTypes)) {
            return res.status(400).json({
                success: false,
                message: "Vehicle types must be an array of valid strings."
            });
        }

        // Create service
        const service = await Service.create({
            provider: provider._id,
            serviceName: serviceName.trim(),
            category: category.trim(),
            description: description?.trim() || "",
            basePrice,
            priceType: priceType || "fixed",
            vehicleTypes: normalizedVehicleTypes.map(
                type => type.trim()
            )
        });

        return res.status(201).json({
            success: true,
            message: "Service added successfully.",
            service
        });

    } catch (error) {
        console.error("Add service error:", error);

        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: "Invalid service information."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to add service."
        });
    }
};


// GET ALL SERVICES BELONGING TO LOGGED-IN PROVIDER
const getMyServices = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.user.id)) {
            return res.status(401).json({
                success: false,
                message: "Invalid provider account."
            });
        }

        const services = await Service.find({
            provider: req.user.id
        })
            .select(serviceResponseFields)
            .sort({ createdAt: -1, _id: -1 })
            .lean();

        return res.status(200).json({
            success: true,
            count: services.length,
            services
        });

    } catch (error) {
        console.error("Get provider services error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve services."
        });
    }
};


// UPDATE A SERVICE
const updateService = async (req, res) => {
    try {
        const provider = await getEligibleProvider(req.user.id);

        if (!provider) {
            return res.status(403).json({
                success: false,
                message: "Provider account is unavailable."
            });
        }

        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid service ID."
            });
        }

        const allowedFields = [
            "serviceName",
            "category",
            "description",
            "basePrice",
            "priceType",
            "vehicleTypes",
            "isAvailable"
        ];

        // Reject unknown fields
        const receivedFields = Object.keys(req.body);

        const invalidFields = receivedFields.filter(
            field => !allowedFields.includes(field)
        );

        if (invalidFields.length > 0) {
            return res.status(400).json({
                success: false,
                message: "One or more fields cannot be updated."
            });
        }

        if (receivedFields.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Please provide at least one field to update."
            });
        }

        const service = await Service.findOne({
            _id: id,
            provider: provider._id
        });

        if (!service) {
            return res.status(404).json({
                success: false,
                message: "Service not found or access denied."
            });
        }

        // Validate text fields if supplied
        const candidateServiceName =
            req.body.serviceName !== undefined
                ? req.body.serviceName
                : service.serviceName;

        const candidateCategory =
            req.body.category !== undefined
                ? req.body.category
                : service.category;

        const candidateDescription =
            req.body.description !== undefined
                ? req.body.description
                : service.description;

        const textError = validateServiceText({
            serviceName: candidateServiceName,
            category: candidateCategory,
            description: candidateDescription
        });

        if (textError) {
            return res.status(400).json({
                success: false,
                message: textError
            });
        }

        // Validate price if supplied
        const candidatePrice =
            req.body.basePrice !== undefined
                ? req.body.basePrice
                : service.basePrice;

        if (!validateBasePrice(candidatePrice)) {
            return res.status(400).json({
                success: false,
                message: "Base price must be a valid non-negative number."
            });
        }

        // Validate price type
        const candidatePriceType =
            req.body.priceType !== undefined
                ? req.body.priceType
                : service.priceType;

        if (!ALLOWED_PRICE_TYPES.includes(candidatePriceType)) {
            return res.status(400).json({
                success: false,
                message: "Invalid price type."
            });
        }

        // Validate vehicle types if supplied
        const candidateVehicleTypes =
            req.body.vehicleTypes !== undefined
                ? req.body.vehicleTypes
                : service.vehicleTypes;

        if (!validateVehicleTypes(candidateVehicleTypes)) {
            return res.status(400).json({
                success: false,
                message: "Vehicle types must be an array of valid strings."
            });
        }

        // Validate availability
        if (
            req.body.isAvailable !== undefined &&
            typeof req.body.isAvailable !== "boolean"
        ) {
            return res.status(400).json({
                success: false,
                message: "isAvailable must be a boolean."
            });
        }

        // Apply validated changes only
        if (req.body.serviceName !== undefined) {
            service.serviceName = req.body.serviceName.trim();
        }

        if (req.body.category !== undefined) {
            service.category = req.body.category.trim();
        }

        if (req.body.description !== undefined) {
            service.description = req.body.description.trim();
        }

        if (req.body.basePrice !== undefined) {
            service.basePrice = req.body.basePrice;
        }

        if (req.body.priceType !== undefined) {
            service.priceType = req.body.priceType;
        }

        if (req.body.vehicleTypes !== undefined) {
            service.vehicleTypes = req.body.vehicleTypes.map(
                type => type.trim()
            );
        }

        if (req.body.isAvailable !== undefined) {
            service.isAvailable = req.body.isAvailable;
        }

        await service.save();

        return res.status(200).json({
            success: true,
            message: "Service updated successfully.",
            service
        });

    } catch (error) {
        console.error("Update service error:", error);

        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: "Invalid service information."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to update service."
        });
    }
};


// DELETE A SERVICE
const deleteService = async (req, res) => {
    try {
        const provider = await getEligibleProvider(req.user.id);

        if (!provider) {
            return res.status(403).json({
                success: false,
                message: "Provider account is unavailable."
            });
        }

        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid service ID."
            });
        }

        // Ownership check is included in the delete query
        const service = await Service.findOneAndDelete({
            _id: id,
            provider: provider._id
        });

        if (!service) {
            return res.status(404).json({
                success: false,
                message: "Service not found or access denied."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Service deleted successfully."
        });

    } catch (error) {
        console.error("Delete service error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to delete service."
        });
    }
};


// EXPORT CONTROLLERS

module.exports = {
    addService,
    getMyServices,
    updateService,
    deleteService
};
