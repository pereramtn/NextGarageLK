
const Provider = require("../models/Provider");
const fs = require("fs");
const path = require("path");

const uploadDirectory = path.resolve(
    __dirname,
    "../uploads/provider-images"
);

// Maximum profile and garage images
const MAX_GARAGE_IMAGES = 3;

// Safely delete an image belonging to provider-images directory
const deleteImageFile = (imagePath) => {
    if (!imagePath) return;

    const filename = path.basename(imagePath);

    if (!/^[a-f0-9-]+\.(jpg|jpeg|png|webp)$/i.test(filename)) {
        return;
    }

    const fullPath = path.resolve(uploadDirectory, filename);

    if (!fullPath.startsWith(uploadDirectory + path.sep)) {
        return;
    }

    if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
    }
};

// Cleanup newly uploaded files
const cleanupUploadedFiles = (files) => {
    files.forEach((file) => {
        try {
            if (file.path && fs.existsSync(file.path)) {
                fs.unlinkSync(file.path);
            }
        } catch (error) {
            console.error("Image cleanup error:", error);
        }
    });
};

// Get uploaded files from multer fields()
const getUploadedFiles = (req) => {
    const files = req.files || {};

    return [
        ...(files.profileImage || []),
        ...(files.garageImages || [])
    ];
};

// Upload provider profile and garage images
const uploadProviderImages = async (req, res) => {
    const uploadedFiles = getUploadedFiles(req);

    try {
        const provider = await Provider.findById(req.user.id);

        if (!provider) {
            cleanupUploadedFiles(uploadedFiles);

            return res.status(404).json({
                success: false,
                message: "Provider not found."
            });
        }

        if (
            provider.isBlocked ||
            provider.adminAccessStatus === "suspended"
        ) {
            cleanupUploadedFiles(uploadedFiles);

            return res.status(403).json({
                success: false,
                message: "Your provider account cannot be updated at this time."
            });
        }

        const profileImages = req.files?.profileImage || [];
        const garageImages = req.files?.garageImages || [];

        if (
            profileImages.length > 1 ||
            garageImages.length > 2
        ) {
            cleanupUploadedFiles(uploadedFiles);

            return res.status(400).json({
                success: false,
                message: "Invalid image upload count."
            });
        }

        if (uploadedFiles.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Please upload at least one image."
            });
        }

        const currentGarageImages = provider.garageImages || [];

        if (
            currentGarageImages.length + garageImages.length >
            MAX_GARAGE_IMAGES
        ) {
            cleanupUploadedFiles(uploadedFiles);

            return res.status(400).json({
                success: false,
                message: `You can upload a maximum of ${MAX_GARAGE_IMAGES} garage images.`
            });
        }

        const oldProfileImage = provider.profileImage;

        if (profileImages.length === 1) {
            provider.profileImage =
                `/uploads/provider-images/${profileImages[0].filename}`;
        }

        if (garageImages.length > 0) {
            const newImages = garageImages.map(
                file => `/uploads/provider-images/${file.filename}`
            );

            provider.garageImages.push(...newImages);
        }

        await provider.save();

        // Delete old profile image only after successful database save
        if (
            profileImages.length === 1 &&
            oldProfileImage
        ) {
            deleteImageFile(oldProfileImage);
        }

        return res.status(200).json({
            success: true,
            message: "Provider images uploaded successfully.",
            images: {
                profileImage: provider.profileImage,
                garageImages: provider.garageImages
            }
        });

    } catch (error) {
        console.error("Provider image upload error:", error);

        cleanupUploadedFiles(uploadedFiles);

        return res.status(500).json({
            success: false,
            message: "Failed to upload provider images."
        });
    }
};


// Delete provider profile image
const deleteProfileImage = async (req, res) => {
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

        if (!provider.profileImage) {
            return res.status(404).json({
                success: false,
                message: "No profile image found."
            });
        }

        const oldImage = provider.profileImage;

        provider.profileImage = null;

        await provider.save();

        deleteImageFile(oldImage);

        return res.status(200).json({
            success: true,
            message: "Profile image deleted successfully."
        });

    } catch (error) {
        console.error("Delete profile image error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to delete profile image."
        });
    }
};


// Delete a garage image
const deleteGarageImage = async (req, res) => {
    try {
        const { imageName } = req.params;

        if (
            !imageName ||
            imageName !== path.basename(imageName) ||
            !/^[a-f0-9-]+\.(jpg|jpeg|png|webp)$/i.test(imageName)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid garage image name."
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

        const imagePath =
            `/uploads/provider-images/${imageName}`;

        const imageExists = provider.garageImages.includes(imagePath);

        if (!imageExists) {
            return res.status(404).json({
                success: false,
                message: "Garage image not found."
            });
        }

        provider.garageImages = provider.garageImages.filter(
            image => image !== imagePath
        );

        await provider.save();

        deleteImageFile(imagePath);

        return res.status(200).json({
            success: true,
            message: "Garage image deleted successfully.",
            garageImages: provider.garageImages
        });

    } catch (error) {
        console.error("Delete garage image error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to delete garage image."
        });
    }
};


module.exports = {
    uploadProviderImages,
    deleteProfileImage,
    deleteGarageImage
};
