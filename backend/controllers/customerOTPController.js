
const crypto = require("crypto");
const OTP = require("../models/OTP");
const generateToken = require("../utils/generateToken");

// SEND CUSTOMER OTP
exports.sendCustomerOTP = async (req, res) => {
    try {
        const phone = String(req.body.phone || "").trim();

        if (!phone) {
            return res.status(400).json({
                success: false,
                message: "Phone number is required."
            });
        }

        const purpose = "customer_booking";

        const existingOTP = await OTP.findOne({
            phone,
            purpose
        });

        if (
            existingOTP &&
            Date.now() - existingOTP.createdAt.getTime() < 60000
        ) {
            return res.status(429).json({
                success: false,
                message: "Please wait 60 seconds before requesting another OTP."
            });
        }

        const otp = crypto
            .randomInt(100000, 1000000)
            .toString();

        const otpHash = crypto
            .createHash("sha256")
            .update(otp)
            .digest("hex");

        await OTP.findOneAndUpdate(
            { phone, purpose },
            {
                phone,
                purpose,
                otpHash,
                attempts: 0,
                expiresAt: new Date(Date.now() + 5 * 60 * 1000)
            },
            {
                upsert: true,
                new: true,
                setDefaultsOnInsert: true
            }
        );

        // Development testing only.
        // Production must send OTP through an SMS gateway.

        if (process.env.NODE_ENV === "development") {
            console.log("Customer Development OTP:", otp);
        }

        res.status(200).json({
            success: true,
            message: "Customer OTP generated successfully.",
            ...(process.env.NODE_ENV === "development"
                ? { developmentOTP: otp }
                : {})
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};


// VERIFY CUSTOMER OTP
exports.verifyCustomerOTP = async (req, res) => {
    try {
        const phone = String(req.body.phone || "").trim();
        const otp = String(req.body.otp || "").trim();

        if (!phone || !otp) {
            return res.status(400).json({
                success: false,
                message: "Phone number and OTP are required."
            });
        }

        if (!/^\d{6}$/.test(otp)) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid 6-digit OTP."
            });
        }

        const otpRecord = await OTP.findOne({
            phone,
            purpose: "customer_booking"
        });

        if (!otpRecord) {
            return res.status(400).json({
                success: false,
                message: "OTP not found or expired."
            });
        }

        if (otpRecord.expiresAt.getTime() < Date.now()) {
            await OTP.deleteOne({ _id: otpRecord._id });

            return res.status(400).json({
                success: false,
                message: "OTP expired. Request a new OTP."
            });
        }

        if (otpRecord.attempts >= 5) {
            await OTP.deleteOne({ _id: otpRecord._id });

            return res.status(429).json({
                success: false,
                message: "Too many attempts. Request a new OTP."
            });
        }

        const enteredHash = crypto
            .createHash("sha256")
            .update(otp)
            .digest("hex");

        const isMatch = crypto.timingSafeEqual(
            Buffer.from(enteredHash, "hex"),
            Buffer.from(otpRecord.otpHash, "hex")
        );

        if (!isMatch) {
            otpRecord.attempts += 1;
            await otpRecord.save();

            return res.status(400).json({
                success: false,
                message: "Incorrect OTP."
            });
        }

        await OTP.deleteOne({
    _id: otpRecord._id
});

// Generate customer JWT token
const token = generateToken(phone, "customer");

res.status(200).json({
    success: true,
    message: "Customer phone number verified successfully.",
    phone,
    isPhoneVerified: true,
    token
});

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};
