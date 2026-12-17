
const Service = require("../models/Service");
const Provider = require("../models/Provider");

// Check whether provider is permitted to manage services
const getEligibleProvider = async (providerId) => {
    const provider = await Provider.findById(providerId);

    if (
        !provider ||
        provider.isBlocked ||
        provider.adminAccessStatus === "suspended"
    ) {
        return null;
    }

    return provider;
};

// Add a new service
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

        if (
            !serviceName ||
            !category ||
            basePrice === undefined ||
            !Number.isFinite(Number(basePrice)) ||
            Number(basePrice) < 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Service name, category and a valid base price are required."
            });
        }

        if (
            priceType !== undefined &&
            !["fixed", "starting_from", "quote"].includes(priceType)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid price type."
            });
        }

        if (
            vehicleTypes !== undefined &&
            !Array.isArray(vehicleTypes)
        ) {
            return res.status(400).json({
                success: false,
                message: "vehicleTypes must be an array."
            });
        }

        const service = await Service.create({
            provider: provider._id,
            serviceName,
            category,
            description,
            basePrice: Number(basePrice),
            priceType: priceType || "fixed",
            vehicleTypes: vehicleTypes || []
        });

        res.status(201).json({
            success: true,
            message: "Service added successfully.",
            service
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// Get all services belonging to logged-in provider
const getMyServices = async (req, res) => {
    try {
        const services = await Service.find({
            provider: req.user.id
        }).sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            count: services.length,
            services
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// Update a service
const updateService = async (req, res) => {
    try {
        const provider = await getEligibleProvider(req.user.id);

        if (!provider) {
            return res.status(403).json({
                success: false,
                message: "Provider account is unavailable."
            });
        }

        const service = await Service.findOne({
            _id: req.params.id,
            provider: provider._id
        });

        if (!service) {
            return res.status(404).json({
                success: false,
                message: "Service not found or access denied."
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

        allowedFields.forEach((field) => {
            if (req.body[field] !== undefined) {
                service[field] = req.body[field];
            }
        });

        if (
            !service.serviceName ||
            !service.category ||
            !Number.isFinite(Number(service.basePrice)) ||
            Number(service.basePrice) < 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide valid service details."
            });
        }

        if (!["fixed", "starting_from", "quote"].includes(service.priceType)) {
            return res.status(400).json({
                success: false,
                message: "Invalid price type."
            });
        }

        if (!Array.isArray(service.vehicleTypes)) {
            return res.status(400).json({
                success: false,
                message: "vehicleTypes must be an array."
            });
        }

        service.basePrice = Number(service.basePrice);

        await service.save();

        res.status(200).json({
            success: true,
            message: "Service updated successfully.",
            service
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// Delete a service
const deleteService = async (req, res) => {
    try {
        const provider = await getEligibleProvider(req.user.id);

        if (!provider) {
            return res.status(403).json({
                success: false,
                message: "Provider account is unavailable."
            });
        }

        const service = await Service.findOneAndDelete({
            _id: req.params.id,
            provider: provider._id
        });

        if (!service) {
            return res.status(404).json({
                success: false,
                message: "Service not found or access denied."
            });
        }

        res.status(200).json({
            success: true,
            message: "Service deleted successfully."
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

module.exports = {
    addService,
    getMyServices,
    updateService,
    deleteService
};
