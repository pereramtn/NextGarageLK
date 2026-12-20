
const Provider = require("../models/Provider");
const mongoose = require("mongoose");
const fs = require("fs");
const path = require("path");
const User = require("../models/User");

// =====================================
// GET PENDING PROVIDERS
// =====================================

exports.getPendingProviders = async (req, res) => {
    try {
        const providers = await Provider.find({
            verificationStatus: "pending",
            documentStatus: "submitted",
            isBlocked: false
        })
            .select("-password +documents")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: providers.length,
            providers
        });
    } catch (error) {
        console.error("Get Pending Providers Error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve pending providers."
        });
    }
};

// =====================================
// APPROVE PROVIDER
// =====================================

exports.approveProvider = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid provider ID."
            });
        }

        const provider = await Provider.findById(id).select("+documents");

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider not found."
            });
        }

        if (provider.isBlocked) {
            return res.status(403).json({
                success: false,
                message: "Blocked providers cannot be approved."
            });
        }

        if (
            provider.documentStatus !== "submitted" ||
            !provider.documents?.nicFront ||
            !provider.documents?.nicBack ||
            !provider.documents?.businessDocument ||
            !Array.isArray(provider.garageImages) ||
            provider.garageImages.length < 1
        ) {
            return res.status(400).json({
                success: false,
                message: "NIC front, NIC back, business registration document and at least one garage photo are required."
            });
        }

        provider.verificationStatus = "approved";
        provider.documentStatus = "approved";
        provider.isVerified = true;
        provider.isActive = false;
        provider.rejectionReason = "";
        provider.approvedBy = req.user.id;
        provider.approvedAt = new Date();

        await provider.save();

        return res.status(200).json({
            success: true,
            message: "Provider approved successfully.",
            provider: {
                id: provider._id,
                name: provider.name,
                businessName: provider.businessName,
                isVerified: provider.isVerified,
                verificationStatus: provider.verificationStatus,
                documentStatus: provider.documentStatus,
                isActive: provider.isActive
            }
        });
    } catch (error) {
        console.error("Approve provider error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to approve provider."
        });
    }
};

// =====================================
// REJECT PROVIDER
// =====================================

exports.rejectProvider = async (req, res) => {
    try {
        const { id } = req.params;
        const { reason } = req.body;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid provider ID."
            });
        }

        if (
            typeof reason !== "string" ||
            !reason.trim() ||
            reason.trim().length > 500
        ) {
            return res.status(400).json({
                success: false,
                message: "Rejection reason is required and must be between 1 and 500 characters."
            });
        }

        const provider = await Provider.findById(id);

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider not found."
            });
        }

        provider.verificationStatus = "rejected";
        provider.documentStatus = "rejected";
        provider.isVerified = false;
        provider.isActive = false;
        provider.rejectionReason = reason.trim();

        await provider.save();

        return res.status(200).json({
            success: true,
            message: "Provider application rejected.",
            rejectionReason: provider.rejectionReason
        });
    } catch (error) {
        console.error("Reject provider error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to reject provider."
        });
    }
};

// =====================================
// SUSPEND PROVIDER
// =====================================

exports.suspendProvider = async (req, res) => {
    try {
        const { id } = req.params;
        const { reason } = req.body;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid provider ID."
            });
        }

        if (
            typeof reason !== "string" ||
            !reason.trim() ||
            reason.trim().length > 500
        ) {
            return res.status(400).json({
                success: false,
                message: "Suspension reason is required and must be between 1 and 500 characters."
            });
        }

        const provider = await Provider.findById(id);

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider not found."
            });
        }

        if (provider.isBlocked) {
            return res.status(403).json({
                success: false,
                message: "This provider is permanently blocked."
            });
        }

        provider.adminAccessStatus = "suspended";
        provider.isActive = false;
        provider.suspensionReason = reason.trim();
        provider.suspendedAt = new Date();
        provider.suspendedBy = req.user.id;

        await provider.save();

        return res.status(200).json({
            success: true,
            message: "Provider temporarily suspended successfully.",
            provider: {
                id: provider._id,
                name: provider.name,
                adminAccessStatus: provider.adminAccessStatus,
                isActive: provider.isActive,
                suspensionReason: provider.suspensionReason,
                suspendedAt: provider.suspendedAt
            }
        });
    } catch (error) {
        console.error("Suspend provider error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to suspend provider."
        });
    }
};

// =====================================
// RESTORE PROVIDER
// =====================================

exports.restoreProvider = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid provider ID."
            });
        }

        const provider = await Provider.findById(id);

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider not found."
            });
        }

        if (provider.isBlocked) {
            return res.status(403).json({
                success: false,
                message: "Permanently blocked provider cannot be restored."
            });
        }

        if (
            provider.verificationStatus !== "approved" ||
            !provider.isVerified ||
            provider.documentStatus !== "approved"
        ) {
            return res.status(403).json({
                success: false,
                message: "Provider verification must be approved first."
            });
        }

        provider.adminAccessStatus = "allowed";
        provider.suspensionReason = "";
        provider.suspendedAt = null;
        provider.suspendedBy = null;
        provider.isActive = false;

        await provider.save();

        return res.status(200).json({
            success: true,
            message: "Provider access restored. Provider can now activate their account.",
            provider: {
                id: provider._id,
                adminAccessStatus: provider.adminAccessStatus,
                isActive: provider.isActive
            }
        });
    } catch (error) {
        console.error("Restore provider error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to restore provider."
        });
    }
};

// =====================================
// GET ALL PROVIDERS
// =====================================

exports.getAllProviders = async (req, res) => {
    try {
        const {
            search,
            verificationStatus,
            adminAccessStatus,
            isActive
        } = req.query;

        const filter = {};

        if (search && search.trim()) {
            const searchRegex = new RegExp(
                search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
                "i"
            );

            filter.$or = [
                { name: searchRegex },
                { phone: searchRegex },
                { businessName: searchRegex }
            ];
        }

        if (
            verificationStatus &&
            ["pending", "approved", "rejected"].includes(verificationStatus)
        ) {
            filter.verificationStatus = verificationStatus;
        }

        if (
            adminAccessStatus &&
            ["allowed", "suspended"].includes(adminAccessStatus)
        ) {
            filter.adminAccessStatus = adminAccessStatus;
        }

        if (isActive === "true" || isActive === "false") {
            filter.isActive = isActive === "true";
        }

        const providers = await Provider.find(filter)
            .select("-password")
            .sort({ createdAt: -1 })
            .limit(200);

        return res.status(200).json({
            success: true,
            count: providers.length,
            providers
        });
    } catch (error) {
        console.error("Get all providers error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to retrieve providers."
        });
    }
};

// =====================================
// GET SINGLE PROVIDER
// =====================================

exports.getProviderDetails = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid provider ID."
            });
        }

        const provider = await Provider.findById(id).select(
            "-password +documents +walletBalance +totalCommissionPaid +totalWalletTopUps"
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
        console.error("Get provider details error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to retrieve provider details."
        });
    }
};

// =====================================
// BLOCK PROVIDER
// =====================================

exports.blockProvider = async (req, res) => {
    try {
        const { id } = req.params;
        const { reason } = req.body;

        if (
            typeof reason !== "string" ||
            !reason.trim() ||
            reason.trim().length > 500
        ) {
            return res.status(400).json({
                success: false,
                message: "Blocking reason is required and must be between 1 and 500 characters."
            });
        }

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid provider ID."
            });
        }

        const provider = await Provider.findById(id);

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider not found."
            });
        }

        if (provider.isBlocked) {
            return res.status(400).json({
                success: false,
                message: "Provider is already blocked."
            });
        }

        provider.isBlocked = true;
        provider.isActive = false;
        provider.adminAccessStatus = "suspended";
        provider.suspensionReason = reason.trim();
        provider.suspendedAt = new Date();
        provider.suspendedBy = req.user.id;

        await provider.save();

        return res.status(200).json({
            success: true,
            message: "Provider blocked successfully.",
            provider: {
                id: provider._id,
                name: provider.name,
                isBlocked: provider.isBlocked,
                isActive: provider.isActive,
                adminAccessStatus: provider.adminAccessStatus,
                suspensionReason: provider.suspensionReason,
                suspendedAt: provider.suspendedAt
            }
        });
    } catch (error) {
        console.error("Block provider error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to block provider."
        });
    }
};

// =====================================
// UNBLOCK PROVIDER
// =====================================

exports.unblockProvider = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid provider ID."
            });
        }

        const provider = await Provider.findById(id);

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider not found."
            });
        }

        if (!provider.isBlocked) {
            return res.status(400).json({
                success: false,
                message: "Provider is not blocked."
            });
        }

        provider.isBlocked = false;
        provider.adminAccessStatus = "suspended";
        provider.isActive = false;

        await provider.save();

        return res.status(200).json({
            success: true,
            message: "Provider unblocked successfully. Admin must restore access before the provider can activate again.",
            provider: {
                id: provider._id,
                name: provider.name,
                isBlocked: provider.isBlocked,
                isActive: provider.isActive,
                adminAccessStatus: provider.adminAccessStatus
            }
        });
    } catch (error) {
        console.error("Unblock provider error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to unblock provider."
        });
    }
};

// =====================================
// VIEW PROVIDER DOCUMENT
// =====================================

exports.viewProviderDocument = async (req, res) => {
    try {
        const { id, documentType, index } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid provider ID."
            });
        }

        const allowedTypes = [
            "nicFront",
            "nicBack",
            "businessDocument",
            "garageImage"
        ];

        if (!allowedTypes.includes(documentType)) {
            return res.status(400).json({
                success: false,
                message: "Invalid document type."
            });
        }

        const provider = await Provider.findById(id).select("+documents");

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider not found."
            });
        }

        let storedFile;

        if (documentType === "garageImage") {
            const imageIndex = Number(index);

            if (
                !Number.isInteger(imageIndex) ||
                imageIndex < 0 ||
                imageIndex >= provider.garageImages.length
            ) {
                return res.status(404).json({
                    success: false,
                    message: "Garage image not found."
                });
            }

            storedFile = provider.garageImages[imageIndex];
        } else {
            storedFile = provider.documents?.[documentType];
        }

        if (!storedFile) {
            return res.status(404).json({
                success: false,
                message: "Document not found."
            });
        }

        const filename = path.basename(storedFile);

        if (!/^[a-f0-9-]+\.(jpg|jpeg|png|pdf)$/i.test(filename)) {
            return res.status(400).json({
                success: false,
                message: "Invalid document filename."
            });
        }

        const uploadDirectory = path.resolve(__dirname, "..", "uploads");
        const filePath = path.resolve(uploadDirectory, filename);

        if (path.dirname(filePath) !== uploadDirectory) {
            return res.status(403).json({
                success: false,
                message: "Access denied."
            });
        }

        if (!fs.existsSync(filePath)) {
            return res.status(404).json({
                success: false,
                message: "Document file does not exist."
            });
        }

        const extension = path.extname(filename).toLowerCase();

        const contentTypes = {
            ".jpg": "image/jpeg",
            ".jpeg": "image/jpeg",
            ".png": "image/png",
            ".pdf": "application/pdf"
        };

        res.setHeader("Content-Type", contentTypes[extension]);
        res.setHeader(
            "Content-Disposition",
            `inline; filename="${filename}"`
        );
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Cache-Control", "private, no-store");

        const stream = fs.createReadStream(filePath);

        stream.on("error", (error) => {
            console.error("Document stream error:", error);

            if (!res.headersSent) {
                res.status(500).json({
                    success: false,
                    message: "Unable to open document."
                });
            } else {
                res.destroy(error);
            }
        });

        stream.pipe(res);
    } catch (error) {
        console.error("View provider document error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to retrieve document."
        });
    }
};

// =====================================
// ADMIN CUSTOMER MANAGEMENT
// =====================================

// GET ALL CUSTOMERS

exports.getAllCustomers = async (req, res) => {
    try {
        const { search, status } = req.query;

        const filter = {
            role: "customer"
        };

        if (search && search.trim()) {
            const searchRegex = new RegExp(
                search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
                "i"
            );

            filter.$or = [
                { name: searchRegex },
                { phone: searchRegex },
                { email: searchRegex }
            ];
        }

        if (status === "active") {
            filter.isBlocked = false;
        } else if (status === "blocked") {
            filter.isBlocked = true;
        }

        const customers = await User.find(filter)
            .select("-password")
            .sort({ createdAt: -1 })
            .limit(200);

        return res.status(200).json({
            success: true,
            count: customers.length,
            customers
        });
    } catch (error) {
        console.error("Get all customers error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to retrieve customers."
        });
    }
};

// GET SINGLE CUSTOMER

exports.getCustomerDetails = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid customer ID."
            });
        }

        const customer = await User.findOne({
            _id: id,
            role: "customer"
        }).select("-password");

        if (!customer) {
            return res.status(404).json({
                success: false,
                message: "Customer not found."
            });
        }

        return res.status(200).json({
            success: true,
            customer
        });
    } catch (error) {
        console.error("Get customer details error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to retrieve customer details."
        });
    }
};

// BLOCK CUSTOMER

exports.blockCustomer = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid customer ID."
            });
        }

        const customer = await User.findOne({
            _id: id,
            role: "customer"
        });

        if (!customer) {
            return res.status(404).json({
                success: false,
                message: "Customer not found."
            });
        }

        if (customer.isBlocked) {
            return res.status(400).json({
                success: false,
                message: "Customer is already blocked."
            });
        }

        customer.isBlocked = true;
        await customer.save();

        return res.status(200).json({
            success: true,
            message: "Customer blocked successfully.",
            customer: {
                id: customer._id,
                name: customer.name,
                isBlocked: customer.isBlocked
            }
        });
    } catch (error) {
        console.error("Block customer error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to block customer."
        });
    }
};

// UNBLOCK CUSTOMER

exports.unblockCustomer = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid customer ID."
            });
        }

        const customer = await User.findOne({
            _id: id,
            role: "customer"
        });

        if (!customer) {
            return res.status(404).json({
                success: false,
                message: "Customer not found."
            });
        }

        if (!customer.isBlocked) {
            return res.status(400).json({
                success: false,
                message: "Customer is not blocked."
            });
        }

        customer.isBlocked = false;
        await customer.save();

        return res.status(200).json({
            success: true,
            message: "Customer unblocked successfully.",
            customer: {
                id: customer._id,
                name: customer.name,
                isBlocked: customer.isBlocked
            }
        });
    } catch (error) {
        console.error("Unblock customer error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to unblock customer."
        });
    }
};
