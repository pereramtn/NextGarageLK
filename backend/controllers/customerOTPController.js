
const crypto = require("crypto");

const OTP = require("../models/OTP");
const generateToken = require("../utils/generateToken");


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

        // Validate phone
        if (!validatePhone(phone)) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid phone number."
            });
        }

        const normalizedPhone = phone.trim();
        const purpose = "customer_booking";

        // Check existing OTP
        const existingOTP = await OTP.findOne({
            phone: normalizedPhone,
            purpose
        });

        // Resend restriction: 60 seconds
        if (
            existingOTP &&
            Date.now() - existingOTP.createdAt.getTime() < 60000
        ) {
            return res.status(429).json({
                success: false,
                message: "Please wait 60 seconds before requesting another OTP."
            });
        }

        // Generate secure 6-digit OTP
        const otp = crypto
            .randomInt(100000, 1000000)
            .toString();

        const otpHash = generateOTPHash(otp);

        // Save OTP with 5-minute expiry
        await OTP.findOneAndUpdate(
            {
                phone: normalizedPhone,
                purpose
            },
            {
                $set: {
                    otpHash,
                    attempts: 0,
                    expiresAt: new Date(Date.now() + 5 * 60 * 1000)
                },
                $setOnInsert: {
                    phone: normalizedPhone,
                    purpose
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
        // Production must send OTP through an SMS gateway.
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

        // Validate phone
        if (!validatePhone(phone)) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid phone number."
            });
        }

        // Strict OTP type validation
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
        const purpose = "customer_booking";
        const now = new Date();

        // Find OTP record
        const otpRecord = await OTP.findOne({
            phone: normalizedPhone,
            purpose
        });

        if (!otpRecord) {
            return res.status(400).json({
                success: false,
                message: "OTP not found or expired."
            });
        }

        // Check expiration
        if (otpRecord.expiresAt.getTime() <= now.getTime()) {
            await OTP.deleteOne({
                _id: otpRecord._id
            });

            return res.status(400).json({
                success: false,
                message: "OTP expired. Request a new OTP."
            });
        }

        // Check maximum attempts
        if (otpRecord.attempts >= 5) {
            await OTP.deleteOne({
                _id: otpRecord._id
            });

            return res.status(429).json({
                success: false,
                message: "Too many attempts. Request a new OTP."
            });
        }

        // Generate hash of entered OTP
        const enteredHash = generateOTPHash(otp);

        // Validate stored hash format
        if (
            typeof otpRecord.otpHash !== "string" ||
            !/^[a-fA-F0-9]{64}$/.test(otpRecord.otpHash)
        ) {
            console.error("Invalid stored customer OTP hash.");

            return res.status(500).json({
                success: false,
                message: "Unable to verify OTP. Please request a new one."
            });
        }

        // Timing-safe comparison
        const isMatch = crypto.timingSafeEqual(
            Buffer.from(enteredHash, "hex"),
            Buffer.from(otpRecord.otpHash, "hex")
        );

        // Handle incorrect OTP using atomic update
        if (!isMatch) {
            const updatedOTP = await OTP.findOneAndUpdate(
                {
                    _id: otpRecord._id,
                    attempts: { $lt: 5 },
                    expiresAt: { $gt: new Date() },
                    otpHash: otpRecord.otpHash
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

            if (updatedOTP.attempts >= 5) {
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

        // Consume OTP atomically.
        // Only one concurrent request can successfully consume it.
        const consumedOTP = await OTP.deleteOne({
            _id: otpRecord._id,
            phone: normalizedPhone,
            purpose,
            otpHash: otpRecord.otpHash,
            attempts: { $lt: 5 },
            expiresAt: { $gt: new Date() }
        });

        if (consumedOTP.deletedCount !== 1) {
            return res.status(400).json({
                success: false,
                message: "OTP is invalid, expired, or has already been used."
            });
        }

        // Generate customer JWT token
        const token = generateToken(
            normalizedPhone,
            "customer"
        );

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
