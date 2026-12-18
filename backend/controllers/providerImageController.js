
const Provider = require("../models/Provider");
const fs = require("fs");
const path = require("path");

const uploadDirectory = path.resolve(
    __dirname,
    "../uploads/provider-images"
);

// Safely delete an image belonging to the provider image directory
const deleteImageFile = (imagePath) => {
    if (!imagePath) return;

    const filename = path.basename(imagePath);

    // Only allow generated image filenames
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


// Upload provider profile and garage images
const uploadProviderImages = async (req, res) => {
    const uploadedFiles = req.files || [];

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

        const profileImages = uploadedFiles.filter(
            file => file.fieldname === "profileImage"
        );

        const garageImages = uploadedFiles.filter(
            file => file.fieldname === "garageImages"
        );

        if (
            profileImages.length > 1 ||
            garageImages.length > 2
        ) {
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

        const oldProfileImage = provider.profileImage;

        if (profileImages.length === 1) {
            provider.profileImage =
                `/uploads/provider-images/${profileImages[0].filename}`;
        }

        if (garageImages.length > 0) {
    const currentGarageImages = provider.garageImages || [];

    if (currentGarageImages.length + garageImages.length > 2) {
        return res.status(400).json({
            success: false,
            message: "You can upload a maximum of 2 garage images."
        });
    }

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

        // Remove newly uploaded files if saving fails
        uploadedFiles.forEach(file => {
            try {
                if (fs.existsSync(file.path)) {
                    fs.unlinkSync(file.path);
                }
            } catch (cleanupError) {
                console.error("Image cleanup error:", cleanupError);
            }
        });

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

        if (!imageName) {
            return res.status(400).json({
                success: false,
                message: "Garage image name is required."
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

        provider.garageImages =
            provider.garageImages.filter(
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
