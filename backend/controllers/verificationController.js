
const crypto = require("crypto");
const fs = require("fs");

const mongoose = require("mongoose");

const Provider = require("../models/Provider");
const OTP = require("../models/OTP");


// CONSTANTS
const OTP_PURPOSE = "provider_verification";
const OTP_EXPIRY_MS = 5 * 60 * 1000;
const OTP_RESEND_DELAY_MS = 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;


// NORMALIZE PHONE NUMBER
const normalizePhone = (phone) => {
    if (typeof phone !== "string") {
        return null;
    }

    const normalized = phone.trim();

    if (!/^[0-9+\-\s()]{7,20}$/.test(normalized)) {
        return null;
    }

    return normalized;
};


// REMOVE UPLOADED FILES WHEN REQUEST FAILS
const cleanupUploadedFiles = (files) => {
    const uploadedFiles = Object.values(files || {}).flat();

    for (const file of uploadedFiles) {
        if (!file?.path) {
            continue;
        }

        try {
            if (fs.existsSync(file.path)) {
                fs.unlinkSync(file.path);
            }
        } catch (error) {
            console.error(
                "Uploaded file cleanup error:",
                error.message
            );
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

        // Check provider account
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

        // Check existing OTP resend restriction
        const existingOTP = await OTP.findOne({
            phone,
            purpose: OTP_PURPOSE
        });

        if (
            existingOTP &&
            Date.now() - existingOTP.createdAt.getTime()
                < OTP_RESEND_DELAY_MS
        ) {
            return res.status(429).json({
                success: false,
                message: "Please wait 60 seconds before requesting another OTP."
            });
        }

        // Generate cryptographically secure OTP
        const otp = crypto
            .randomInt(100000, 1000000)
            .toString();

        const otpHash = crypto
            .createHash("sha256")
            .update(otp)
            .digest("hex");

        await OTP.findOneAndUpdate(
            {
                phone,
                purpose: OTP_PURPOSE
            },
            {
                $set: {
                    otpHash,
                    attempts: 0,
                    expiresAt: new Date(
                        Date.now() + OTP_EXPIRY_MS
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

        // Development testing only.
        // Production must use a real SMS gateway.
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
    try {
        const phone = normalizePhone(req.body.phone);
        const otp = req.body.otp;

        if (!phone || typeof otp !== "string") {
            return res.status(400).json({
                success: false,
                message: "Valid phone number and OTP are required."
            });
        }

        if (!/^\d{6}$/.test(otp)) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid 6-digit OTP."
            });
        }

        // Find OTP record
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

        // Check expiry
        if (otpRecord.expiresAt.getTime() <= Date.now()) {
            await OTP.deleteOne({
                _id: otpRecord._id
            });

            return res.status(400).json({
                success: false,
                message: "OTP expired. Request a new OTP."
            });
        }

        // Check maximum attempts
        if (otpRecord.attempts >= MAX_OTP_ATTEMPTS) {
            await OTP.deleteOne({
                _id: otpRecord._id
            });

            return res.status(429).json({
                success: false,
                message: "Too many attempts. Request a new OTP."
            });
        }

        // Validate stored hash format
        if (
            typeof otpRecord.otpHash !== "string" ||
            !/^[a-fA-F0-9]{64}$/.test(otpRecord.otpHash)
        ) {
            await OTP.deleteOne({
                _id: otpRecord._id
            });

            return res.status(400).json({
                success: false,
                message: "Invalid OTP record. Request a new OTP."
            });
        }

        // Hash entered OTP
        const enteredHash = crypto
            .createHash("sha256")
            .update(otp)
            .digest("hex");

        const isMatch = crypto.timingSafeEqual(
            Buffer.from(enteredHash, "hex"),
            Buffer.from(otpRecord.otpHash, "hex")
        );

        if (!isMatch) {
            // Atomic increment prevents concurrent requests
            // from overwriting each other's attempt counts.
            const updatedOTP = await OTP.findOneAndUpdate(
                {
                    _id: otpRecord._id,
                    attempts: { $lt: MAX_OTP_ATTEMPTS }
                },
                {
                    $inc: {
                        attempts: 1
                    }
                },
                {
                    new: true
                }
            );

            if (!updatedOTP) {
                return res.status(429).json({
                    success: false,
                    message: "Too many attempts. Request a new OTP."
                });
            }

            if (updatedOTP.attempts >= MAX_OTP_ATTEMPTS) {
                await OTP.deleteOne({
                    _id: updatedOTP._id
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

        // Consume the matching OTP before verifying the account.
        // Only one concurrent request can successfully consume it.
        const consumedOTP = await OTP.findOneAndDelete({
            _id: otpRecord._id,
            otpHash: otpRecord.otpHash,
            attempts: { $lt: MAX_OTP_ATTEMPTS },
            expiresAt: { $gt: new Date() }
        });

        if (!consumedOTP) {
            return res.status(400).json({
                success: false,
                message: "OTP is invalid, expired or already used."
            });
        }

        // Verify provider only if account is not blocked
        const provider = await Provider.findOneAndUpdate(
            {
                phone,
                isBlocked: false,
                isPhoneVerified: false
            },
            {
                $set: {
                    isPhoneVerified: true
                }
            },
            {
                new: true,
                runValidators: true
            }
        ).select("_id");

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider not found, already verified or blocked."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Phone number verified successfully.",
            isPhoneVerified: true
        });

    } catch (error) {
        console.error("Verify provider OTP error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to verify OTP. Please try again."
        });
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

        // Explicitly retrieve hidden verification documents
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

        // Do not allow providers to replace approved documents
        // without an admin rejection or review process.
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

        // Required document validation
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

        // Ensure uploaded files have valid filenames
        const allFiles = Object.values(files).flat();

        const invalidFile = allFiles.some(file =>
            !file ||
            typeof file.filename !== "string" ||
            !file.filename.trim()
        );

        if (invalidFile) {
            cleanupUploadedFiles(files);

            return res.status(400).json({
                success: false,
                message: "Invalid verification document upload."
            });
        }

        const businessDocument = files.businessDocument?.[0];

        // Update private verification document references
        provider.documents = {
            nicFront: files.nicFront[0].filename,
            nicBack: files.nicBack[0].filename,
            garagePhoto: files.garagePhoto[0].filename,
            businessDocument: businessDocument
                ? businessDocument.filename
                : null
        };

        provider.documentStatus = "submitted";
        provider.verificationStatus = "pending";
        provider.isVerified = false;
        provider.isActive = false;
        provider.rejectionReason = "";

        await provider.save();

        // Do not return document filenames or document paths.
        return res.status(200).json({
            success: true,
            message: "Documents submitted successfully. Awaiting admin review.",
            documentStatus: provider.documentStatus
        });

    } catch (error) {
        console.error("Upload verification documents error:", error);

        // Remove newly uploaded files if database update fails.
        cleanupUploadedFiles(files);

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
