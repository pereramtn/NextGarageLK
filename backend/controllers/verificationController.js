
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const { fileTypeFromFile } = require("file-type");

const Provider = require("../models/Provider");
const OTP = require("../models/OTP");

// CONSTANTS
const OTP_PURPOSE = "provider_verification";
const OTP_EXPIRY_MS = 5 * 60 * 1000;
const OTP_RESEND_DELAY_MS = 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

const uploadDir = path.resolve(__dirname, "../uploads");

const allowedMimeTypes = [
    "image/jpeg",
    "image/png",
    "application/pdf"
];

// NORMALIZE PHONE NUMBER
const normalizePhone = (phone) => {
    if (typeof phone !== "string") return null;

    const normalized = phone.trim();

    if (!/^[0-9+\-\s()]{7,20}$/.test(normalized)) {
        return null;
    }

    return normalized;
};

// GENERATE OTP HASH
const generateOTPHash = (otp) => {
    return crypto
        .createHash("sha256")
        .update(otp)
        .digest("hex");
};

// CLEAN UP NEWLY UPLOADED FILES
const cleanupUploadedFiles = (files) => {
    const uploadedFiles = Object.values(files || {}).flat();

    for (const file of uploadedFiles) {
        if (!file?.path) continue;

        try {
            const resolvedPath = path.resolve(file.path);

            if (
                resolvedPath.startsWith(uploadDir + path.sep) &&
                fs.existsSync(resolvedPath)
            ) {
                fs.unlinkSync(resolvedPath);
            }
        } catch (error) {
            console.error(
                "Uploaded file cleanup error:",
                error.message
            );
        }
    }
};

// DELETE OLD VERIFICATION DOCUMENTS SAFELY
const deleteOldDocuments = (documents, newFilenames) => {
    if (!documents) return;

    const newFileSet = new Set(newFilenames);

    const oldFilenames = [
        documents.nicFront,
        documents.nicBack,
        documents.garagePhoto,
        documents.businessDocument
    ];

    for (const filename of oldFilenames) {
        if (
            typeof filename !== "string" ||
            !filename.trim() ||
            newFileSet.has(filename)
        ) {
            continue;
        }

        // Only UUID-based filenames are accepted.
        if (
            !/^[0-9a-f-]{36}\.(jpg|jpeg|png|pdf)$/i.test(filename)
        ) {
            continue;
        }

        const filePath = path.resolve(uploadDir, filename);

        if (!filePath.startsWith(uploadDir + path.sep)) {
            continue;
        }

        try {
            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
            }
        } catch (error) {
            console.error(
                "Old verification document cleanup error:",
                error.message
            );
        }
    }
};

// VALIDATE ACTUAL FILE CONTENT
const validateDocumentFiles = async (files) => {
    const allFiles = Object.values(files || {}).flat();

    for (const file of allFiles) {
        if (
            !file ||
            typeof file.filename !== "string" ||
            !file.filename.trim() ||
            !file.path
        ) {
            throw new Error("INVALID_DOCUMENT");
        }

        const resolvedPath = path.resolve(file.path);

        if (!resolvedPath.startsWith(uploadDir + path.sep)) {
            throw new Error("INVALID_DOCUMENT");
        }

        const fileType = await fileTypeFromFile(resolvedPath);

        if (
            !fileType ||
            !allowedMimeTypes.includes(fileType.mime)
        ) {
            throw new Error("INVALID_DOCUMENT");
        }

        const expectedExtension = {
            "image/jpeg": [".jpg", ".jpeg"],
            "image/png": [".png"],
            "application/pdf": [".pdf"]
        };

        const actualExtension = path.extname(file.filename).toLowerCase();

        if (!expectedExtension[fileType.mime].includes(actualExtension)) {
            throw new Error("INVALID_DOCUMENT");
        }
    }
};

// SEND PROVIDER OTP
exports.sendOTP = async (req, res) => {
    try {
        const phone = normalizePhone(req.body.phone);

        if (!phone) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid phone number."
            });
        }

        const provider = await Provider.findOne({
            phone
        }).select("_id phone isPhoneVerified isBlocked");

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider not found. Please register first."
            });
        }

        if (provider.isBlocked) {
            return res.status(403).json({
                success: false,
                message: "This provider account is blocked."
            });
        }

        if (provider.isPhoneVerified) {
            return res.status(400).json({
                success: false,
                message: "Phone number is already verified."
            });
        }

        const otp = crypto
            .randomInt(100000, 1000000)
            .toString();

        const otpHash = generateOTPHash(otp);
        const now = new Date();

        const resendAllowedBefore = new Date(
            now.getTime() - OTP_RESEND_DELAY_MS
        );

        try {
            await OTP.findOneAndUpdate(
                {
                    phone,
                    purpose: OTP_PURPOSE,
                    $or: [
                        { updatedAt: { $lte: resendAllowedBefore } },
                        { updatedAt: { $exists: false } }
                    ]
                },
                {
                    $set: {
                        otpHash,
                        attempts: 0,
                        expiresAt: new Date(
                            now.getTime() + OTP_EXPIRY_MS
                        )
                    },
                    $setOnInsert: {
                        phone,
                        purpose: OTP_PURPOSE
                    }
                },
                {
                    upsert: true,
                    new: true,
                    setDefaultsOnInsert: true,
                    runValidators: true
                }
            );
        } catch (error) {
            if (error.code === 11000) {
                return res.status(429).json({
                    success: false,
                    message: "Please wait 60 seconds before requesting another OTP."
                });
            }

            throw error;
        }

        if (process.env.NODE_ENV === "development") {
            console.log("Provider Development OTP:", otp);
        }

        return res.status(200).json({
            success: true,
            message: "OTP generated successfully.",
            ...(process.env.NODE_ENV === "development"
                ? { developmentOTP: otp }
                : {})
        });

    } catch (error) {
        console.error("Send provider OTP error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to generate OTP. Please try again."
        });
    }
};

// VERIFY PROVIDER OTP
exports.verifyOTP = async (req, res) => {
    let session;

    try {
        const phone = normalizePhone(req.body.phone);
        const otp = req.body.otp;

        if (
            !phone ||
            typeof otp !== "string" ||
            !/^\d{6}$/.test(otp)
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid phone number and 6-digit OTP are required."
            });
        }

        const otpRecord = await OTP.findOne({
            phone,
            purpose: OTP_PURPOSE
        });

        if (!otpRecord) {
            return res.status(400).json({
                success: false,
                message: "OTP not found or expired. Request a new OTP."
            });
        }

        if (otpRecord.expiresAt.getTime() <= Date.now()) {
            await OTP.deleteOne({
                _id: otpRecord._id,
                otpHash: otpRecord.otpHash
            });

            return res.status(400).json({
                success: false,
                message: "OTP expired. Request a new OTP."
            });
        }

        if (otpRecord.attempts >= MAX_OTP_ATTEMPTS) {
            await OTP.deleteOne({
                _id: otpRecord._id,
                otpHash: otpRecord.otpHash
            });

            return res.status(429).json({
                success: false,
                message: "Too many attempts. Request a new OTP."
            });
        }

        if (
            typeof otpRecord.otpHash !== "string" ||
            !/^[a-fA-F0-9]{64}$/.test(otpRecord.otpHash)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid OTP record. Request a new OTP."
            });
        }

        const enteredHash = generateOTPHash(otp);

        const isMatch = crypto.timingSafeEqual(
            Buffer.from(enteredHash, "hex"),
            Buffer.from(otpRecord.otpHash, "hex")
        );

        if (!isMatch) {
            const updatedOTP = await OTP.findOneAndUpdate(
                {
                    _id: otpRecord._id,
                    phone,
                    purpose: OTP_PURPOSE,
                    otpHash: otpRecord.otpHash,
                    attempts: { $lt: MAX_OTP_ATTEMPTS },
                    expiresAt: { $gt: new Date() }
                },
                {
                    $inc: { attempts: 1 }
                },
                { new: true }
            );

            if (!updatedOTP) {
                return res.status(429).json({
                    success: false,
                    message: "OTP is no longer valid. Request a new OTP."
                });
            }

            if (updatedOTP.attempts >= MAX_OTP_ATTEMPTS) {
                await OTP.deleteOne({
                    _id: updatedOTP._id,
                    otpHash: updatedOTP.otpHash
                });

                return res.status(429).json({
                    success: false,
                    message: "Too many attempts. Request a new OTP."
                });
            }

            return res.status(400).json({
                success: false,
                message: "Incorrect OTP."
            });
        }

        session = await mongoose.startSession();

        await session.withTransaction(async () => {
            const consumedOTP = await OTP.findOneAndDelete({
                _id: otpRecord._id,
                phone,
                purpose: OTP_PURPOSE,
                otpHash: otpRecord.otpHash,
                attempts: { $lt: MAX_OTP_ATTEMPTS },
                expiresAt: { $gt: new Date() }
            }).session(session);

            if (!consumedOTP) {
                throw new Error("OTP_INVALID");
            }

            const provider = await Provider.findOneAndUpdate(
                {
                    phone,
                    isBlocked: false,
                    isPhoneVerified: false
                },
                {
                    $set: { isPhoneVerified: true }
                },
                {
                    new: true,
                    runValidators: true,
                    session
                }
            ).select("_id");

            if (!provider) {
                throw new Error("PROVIDER_UNAVAILABLE");
            }
        });

        return res.status(200).json({
            success: true,
            message: "Phone number verified successfully.",
            isPhoneVerified: true
        });

    } catch (error) {
        if (
            error.message === "OTP_INVALID" ||
            error.message === "PROVIDER_UNAVAILABLE"
        ) {
            return res.status(400).json({
                success: false,
                message: error.message === "OTP_INVALID"
                    ? "OTP is invalid, expired or already used."
                    : "Provider not found, already verified or blocked."
            });
        }

        console.error("Verify provider OTP error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to verify OTP. Please try again."
        });

    } finally {
        if (session) {
            await session.endSession();
        }
    }
};

// UPLOAD VERIFICATION DOCUMENTS
exports.uploadDocuments = async (req, res) => {
    const files = req.files || {};

    try {
        const providerId = req.user.id;

        if (!mongoose.isValidObjectId(providerId)) {
            cleanupUploadedFiles(files);

            return res.status(401).json({
                success: false,
                message: "Invalid provider account."
            });
        }

        const provider = await Provider.findById(providerId)
            .select("+documents");

        if (!provider || provider.isBlocked) {
            cleanupUploadedFiles(files);

            return res.status(403).json({
                success: false,
                message: "Provider account is unavailable."
            });
        }

        if (provider.adminAccessStatus === "suspended") {
            cleanupUploadedFiles(files);

            return res.status(403).json({
                success: false,
                message: "Your provider account is suspended."
            });
        }

        if (!provider.isPhoneVerified) {
            cleanupUploadedFiles(files);

            return res.status(403).json({
                success: false,
                message: "Verify your phone number first."
            });
        }

        if (
            provider.documentStatus === "approved" ||
            provider.verificationStatus === "approved"
        ) {
            cleanupUploadedFiles(files);

            return res.status(409).json({
                success: false,
                message: "Your documents are already approved."
            });
        }

        if (
            !files.nicFront?.[0] ||
            !files.nicBack?.[0] ||
            !files.garagePhoto?.[0]
        ) {
            cleanupUploadedFiles(files);

            return res.status(400).json({
                success: false,
                message: "NIC front, NIC back and garage photo are required."
            });
        }

        await validateDocumentFiles(files);

        const businessDocument = files.businessDocument?.[0];

        // Keep existing business document if no replacement is uploaded.
        const oldDocuments = {
            nicFront: provider.documents?.nicFront,
            nicBack: provider.documents?.nicBack,
            garagePhoto: provider.documents?.garagePhoto,
            businessDocument: provider.documents?.businessDocument
        };

        const newDocuments = {
            nicFront: files.nicFront[0].filename,
            nicBack: files.nicBack[0].filename,
            garagePhoto: files.garagePhoto[0].filename,
            businessDocument: businessDocument
                ? businessDocument.filename
                : oldDocuments.businessDocument || null
        };

        provider.documents = newDocuments;
        provider.documentStatus = "submitted";
        provider.verificationStatus = "pending";
        provider.isVerified = false;
        provider.isActive = false;
        provider.rejectionReason = "";

        await provider.save();

        // Delete old files only after database save succeeds.
        const newFilenames = Object.values(newDocuments).filter(Boolean);

        deleteOldDocuments(oldDocuments, newFilenames);

        return res.status(200).json({
            success: true,
            message: "Documents submitted successfully. Awaiting admin review.",
            documentStatus: provider.documentStatus
        });

    } catch (error) {
        console.error("Upload verification documents error:", error);

        cleanupUploadedFiles(files);

        if (
            error.message === "INVALID_DOCUMENT" ||
            error.message === "Unsupported file type"
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid document content. Only genuine JPG, PNG and PDF files are allowed."
            });
        }

        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: "Invalid verification document information."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to upload verification documents."
        });
    }
};
