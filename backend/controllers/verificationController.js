
const crypto = require("crypto");

const Provider = require("../models/Provider");
const OTP = require("../models/OTP");

// SEND PROVIDER OTP
exports.sendOTP = async (req, res) => {
    try {
        const { phone } = req.body;

        if (!phone) {
            return res.status(400).json({
                success: false,
                message: "Phone number is required."
            });
        }

        const provider = await Provider.findOne({ phone });

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider not found. Register first."
            });
        }

        if (provider.isPhoneVerified) {
            return res.status(400).json({
                success: false,
                message: "Phone number already verified."
            });
        }

        const purpose = "provider_verification";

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
        // Production must use an SMS gateway.

        if (process.env.NODE_ENV === "development") {
            console.log("Development OTP:", otp);
        }

        res.status(200).json({
            success: true,
            message: "OTP generated successfully.",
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


// VERIFY PROVIDER OTP
exports.verifyOTP = async (req, res) => {
    try {
        const { phone, otp } = req.body;

        if (!phone || !otp) {
            return res.status(400).json({
                success: false,
                message: "Phone and OTP are required."
            });
        }

        const purpose = "provider_verification";

        const otpRecord = await OTP.findOne({
            phone,
            purpose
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
            .update(String(otp))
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

        const provider = await Provider.findOneAndUpdate(
            {
                phone,
                isBlocked: false
            },
            {
                isPhoneVerified: true
            },
            {
                new: true
            }
        );

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider not found or blocked."
            });
        }

        await OTP.deleteOne({ _id: otpRecord._id });

        res.status(200).json({
            success: true,
            message: "Phone number verified successfully.",
            isPhoneVerified: true
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};


// UPLOAD VERIFICATION DOCUMENTS
exports.uploadDocuments = async (req, res) => {
    try {
        const provider = await Provider.findById(req.user.id);

        if (!provider || provider.isBlocked) {
            return res.status(404).json({
                success: false,
                message: "Provider not found or blocked."
            });
        }

        if (!provider.isPhoneVerified) {
            return res.status(403).json({
                success: false,
                message: "Verify your phone number first."
            });
        }

        const files = req.files || {};

        if (
            !files.nicFront ||
            !files.nicBack ||
            !files.garagePhoto
        ) {
            return res.status(400).json({
                success: false,
                message: "NIC front, NIC back and garage photo are required."
            });
        }

        const businessDocument =
            files.businessDocument?.[0];

        provider.documents = {
            nicFront: files.nicFront[0].filename,
            nicBack: files.nicBack[0].filename,
            garagePhoto: files.garagePhoto[0].filename,
            businessDocument: businessDocument
                ? businessDocument.filename
                : undefined
        };

        provider.documentStatus = "submitted";
        provider.verificationStatus = "pending";
        provider.isVerified = false;
        provider.isActive = false;
        provider.rejectionReason = "";

        await provider.save();

        res.status(200).json({
            success: true,
            message: "Documents submitted successfully. Awaiting admin review.",
            documentStatus: provider.documentStatus
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};
