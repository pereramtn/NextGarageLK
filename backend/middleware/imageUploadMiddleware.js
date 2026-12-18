
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const uploadDir = path.join(
    __dirname,
    "../uploads/provider-images"
);

if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },

    filename: (req, file, cb) => {
        const extension = path.extname(file.originalname).toLowerCase();
        const uniqueName = crypto.randomUUID() + extension;

        cb(null, uniqueName);
    }
});

const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp"
];

const fileFilter = (req, file, cb) => {
    if (allowedTypes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error("Only JPG, PNG and WEBP images are allowed."));
    }
};

const imageUpload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 3
    }
});

// Validate actual file signatures after upload
const validateUploadedImages = async (req, res, next) => {
    const files = Object.values(req.files || {}).flat();

    try {
        const { fileTypeFromFile } = await import("file-type");

        for (const file of files) {
            const fileType = await fileTypeFromFile(file.path);

            if (!fileType || !allowedTypes.includes(fileType.mime)) {
                const error = new Error(
                    "Invalid image content. Only genuine JPG, PNG and WEBP images are allowed."
                );

                error.status = 400;
                throw error;
            }
        }

        next();

    } catch (error) {
        // Remove uploaded files if validation fails
        for (const file of files) {
    try {
        if (fs.existsSync(file.path)) {
            fs.unlinkSync(file.path);
        }
    } catch (cleanupError) {
        console.error(
            "Failed to remove invalid uploaded image:",
            cleanupError.message
        );
    }
}

        next(error);
    }
};

module.exports = {
    imageUpload,
    validateUploadedImages
};
