
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

// =========================================
// UPLOAD DIRECTORIES
// =========================================

const uploadDir = path.join(__dirname, "../uploads");

const receiptDir = path.join(
    uploadDir,
    "booking-receipts"
);

// Create required directories
[uploadDir, receiptDir].forEach((dir) => {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
});

// =========================================
// ALLOWED FILE TYPES
// =========================================

const allowedTypes = {
    "image/jpeg": [".jpg", ".jpeg"],
    "image/png": [".png"],
    "application/pdf": [".pdf"]
};

// =========================================
// FILE VALIDATION
// =========================================

const fileFilter = (req, file, cb) => {
    const extension = path
        .extname(file.originalname)
        .toLowerCase();

    const allowedExtensions = allowedTypes[file.mimetype];

    if (
        !allowedExtensions ||
        !allowedExtensions.includes(extension)
    ) {
        return cb(
            new Error(
                "Only valid JPG, PNG and PDF files are allowed."
            )
        );
    }

    cb(null, true);
};

// =========================================
// GENERATE UNIQUE FILENAME
// =========================================

const generateFilename = (file) => {
    return (
        crypto.randomUUID() +
        path.extname(file.originalname).toLowerCase()
    );
};

// =========================================
// GENERAL UPLOAD STORAGE
// =========================================

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },

    filename: (req, file, cb) => {
        cb(null, generateFilename(file));
    }
});

// General uploads: Business documents and other files
const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 6
    }
});

// =========================================
// COMMISSION PAYMENT PROOF UPLOAD
// =========================================

const paymentProofUpload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 1
    }
});

// =========================================
// BOOKING RECEIPT STORAGE
// =========================================

const receiptStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, receiptDir);
    },

    filename: (req, file, cb) => {
        cb(null, generateFilename(file));
    }
});

// Booking receipt upload: One file only
const receiptUpload = multer({
    storage: receiptStorage,
    fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 1
    }
});

// =========================================
// EXPORTS
// =========================================

module.exports = upload;

module.exports.paymentProofUpload = paymentProofUpload;

module.exports.receiptUpload = receiptUpload;
