
const crypto = require("crypto");

const OTP = require("../models/OTP");
const generateToken = require("../utils/generateToken");

// CONSTANTS
const OTP_PURPOSE = "customer_booking";
const OTP_EXPIRY_MS = 5 * 60 * 1000;
const OTP_RESEND_DELAY_MS = 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

// PHONE VALIDATION
const validatePhone = (phone) => {
    return (
        typeof phone === "string" &&
        phone.trim().length <= 20 &&
        /^[0-9+\-\s()]{7,20}$/.test(phone.trim())
    );
};

// GENERATE OTP HASH
const generateOTPHash = (otp) => {
    return crypto
        .createHash("sha256")
        .update(otp)
        .digest("hex");
};

// SEND CUSTOMER OTP
exports.sendCustomerOTP = async (req, res) => {
    try {
        const phone = req.body.phone;

        if (!validatePhone(phone)) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid phone number."
            });
        }

        const normalizedPhone = phone.trim();

        const otp = crypto
            .randomInt(100000, 1000000)
            .toString();

        const otpHash = generateOTPHash(otp);

        const now = new Date();

        const resendAllowedBefore = new Date(
            now.getTime() - OTP_RESEND_DELAY_MS
        );

        // ATOMIC RESEND COOLDOWN
        try {
            await OTP.findOneAndUpdate(
                {
                    phone: normalizedPhone,
                    purpose: OTP_PURPOSE,
                    $or: [
                        {
                            updatedAt: {
                                $lte: resendAllowedBefore
                            }
                        },
                        {
                            updatedAt: {
                                $exists: false
                            }
                        }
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
                        phone: normalizedPhone,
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
            // Existing OTP is still within cooldown,
            // or another concurrent request created it.
            if (error.code === 11000) {
                return res.status(429).json({
                    success: false,
                    message: "Please wait 60 seconds before requesting another OTP."
                });
            }

            throw error;
        }

        // DEVELOPMENT ONLY
        if (process.env.NODE_ENV === "development") {
            console.log("Customer Development OTP:", otp);
        }

        return res.status(200).json({
            success: true,
            message: "Customer OTP generated successfully.",
            ...(process.env.NODE_ENV === "development"
                ? { developmentOTP: otp }
                : {})
        });

    } catch (error) {
        console.error("Send customer OTP error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to send OTP. Please try again later."
        });
    }
};

// VERIFY CUSTOMER OTP
exports.verifyCustomerOTP = async (req, res) => {
    try {
        const { phone, otp } = req.body;

        if (!validatePhone(phone)) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid phone number."
            });
        }

        if (
            typeof otp !== "string" ||
            !/^\d{6}$/.test(otp)
        ) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid 6-digit OTP."
            });
        }

        const normalizedPhone = phone.trim();
        const now = new Date();

        // FIND OTP
        const otpRecord = await OTP.findOne({
            phone: normalizedPhone,
            purpose: OTP_PURPOSE
        });

        if (!otpRecord) {
            return res.status(400).json({
                success: false,
                message: "OTP not found or expired."
            });
        }

        // CHECK EXPIRATION
        if (otpRecord.expiresAt.getTime() <= now.getTime()) {
            await OTP.deleteOne({
                _id: otpRecord._id,
                phone: normalizedPhone,
                purpose: OTP_PURPOSE
            });

            return res.status(400).json({
                success: false,
                message: "OTP expired. Request a new OTP."
            });
        }

        // CHECK MAXIMUM ATTEMPTS
        if (otpRecord.attempts >= MAX_OTP_ATTEMPTS) {
            await OTP.deleteOne({
                _id: otpRecord._id,
                phone: normalizedPhone,
                purpose: OTP_PURPOSE
            });

            return res.status(429).json({
                success: false,
                message: "Too many attempts. Request a new OTP."
            });
        }

        // VALIDATE STORED HASH
        if (
            typeof otpRecord.otpHash !== "string" ||
            !/^[a-fA-F0-9]{64}$/.test(otpRecord.otpHash)
        ) {
            await OTP.deleteOne({
                _id: otpRecord._id,
                otpHash: otpRecord.otpHash
            });

            return res.status(400).json({
                success: false,
                message: "Invalid OTP record. Request a new OTP."
            });
        }

        // TIMING-SAFE COMPARISON
        const enteredHash = generateOTPHash(otp);

        const isMatch = crypto.timingSafeEqual(
            Buffer.from(enteredHash, "hex"),
            Buffer.from(otpRecord.otpHash, "hex")
        );

        // HANDLE INCORRECT OTP
        if (!isMatch) {
            const updatedOTP = await OTP.findOneAndUpdate(
                {
                    _id: otpRecord._id,
                    phone: normalizedPhone,
                    purpose: OTP_PURPOSE,
                    otpHash: otpRecord.otpHash,
                    attempts: {
                        $lt: MAX_OTP_ATTEMPTS
                    },
                    expiresAt: {
                        $gt: new Date()
                    }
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

        // GENERATE TOKEN BEFORE CONSUMING OTP
        // If token generation fails, the OTP remains available.
        const token = generateToken(
            normalizedPhone,
            "customer"
        );

        // ATOMIC OTP CONSUMPTION
        const consumedOTP = await OTP.deleteOne({
            _id: otpRecord._id,
            phone: normalizedPhone,
            purpose: OTP_PURPOSE,
            otpHash: otpRecord.otpHash,
            attempts: {
                $lt: MAX_OTP_ATTEMPTS
            },
            expiresAt: {
                $gt: new Date()
            }
        });

        if (consumedOTP.deletedCount !== 1) {
            return res.status(400).json({
                success: false,
                message: "OTP is invalid, expired, or has already been used."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Customer phone number verified successfully.",
            phone: normalizedPhone,
            isPhoneVerified: true,
            token
        });

    } catch (error) {
        console.error("Verify customer OTP error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to verify OTP. Please try again later."
        });
    }
};
