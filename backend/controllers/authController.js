
const bcrypt = require("bcryptjs");

const User = require("../models/User");
const Provider = require("../models/Provider");

const generateToken = require("../utils/generateToken");


// PASSWORD VALIDATION
const validatePassword = (password) => {
    if (typeof password !== "string") {
        return "Password must be a string.";
    }

    if (password.length < 8) {
        return "Password must contain at least 8 characters.";
    }

    if (Buffer.byteLength(password, "utf8") > 72) {
        return "Password must not exceed 72 UTF-8 bytes.";
    }

    return null;
};


// PHONE VALIDATION
const validatePhone = (phone) => {
    if (
        typeof phone !== "string" ||
        !phone.trim() ||
        phone.trim().length > 20 ||
        !/^[0-9+\-\s()]{7,20}$/.test(phone.trim())
    ) {
        return false;
    }

    return true;
};


// EMAIL VALIDATION
const validateEmail = (email) => {
    if (email === undefined || email === null || email === "") {
        return {
            valid: true,
            value: undefined
        };
    }

    if (
        typeof email !== "string" ||
        email.trim().length > 254
    ) {
        return {
            valid: false
        };
    }

    const normalizedEmail = email.trim().toLowerCase();

    if (
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
    ) {
        return {
            valid: false
        };
    }

    return {
        valid: true,
        value: normalizedEmail
    };
};


// PROVIDER REGISTRATION
exports.registerProvider = async (req, res) => {
    try {
        const {
            name,
            phone,
            email,
            password,
            businessName,
            businessAddress,
            longitude,
            latitude
        } = req.body;

        // Required field validation
        if (
            typeof name !== "string" ||
            typeof businessName !== "string" ||
            typeof businessAddress !== "string" ||
            !name.trim() ||
            !businessName.trim() ||
            !businessAddress.trim() ||
            longitude === undefined ||
            latitude === undefined
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide all required fields."
            });
        }

        // Password validation
        const passwordError = validatePassword(password);

        if (passwordError) {
            return res.status(400).json({
                success: false,
                message: passwordError
            });
        }

        // Phone validation
        if (!validatePhone(phone)) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid phone number."
            });
        }

        const normalizedPhone = phone.trim();

        // Field length validation
        if (
            name.trim().length > 100 ||
            businessName.trim().length > 150 ||
            businessAddress.trim().length > 250
        ) {
            return res.status(400).json({
                success: false,
                message: "One or more fields exceed the allowed length."
            });
        }

        // Email validation
        const emailValidation = validateEmail(email);

        if (!emailValidation.valid) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid email address."
            });
        }

        const normalizedEmail = emailValidation.value;

        // Coordinate type validation
        if (
            !["string", "number"].includes(typeof longitude) ||
            !["string", "number"].includes(typeof latitude) ||
            String(longitude).trim() === "" ||
            String(latitude).trim() === ""
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid location coordinates."
            });
        }

        const lng = Number(longitude);
        const lat = Number(latitude);

        if (
            !Number.isFinite(lng) ||
            !Number.isFinite(lat) ||
            lng < -180 ||
            lng > 180 ||
            lat < -90 ||
            lat > 90
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid location coordinates."
            });
        }

        // Check existing provider account
        const existingProvider = await Provider.findOne({
            $or: [
                { phone: normalizedPhone },
                ...(normalizedEmail
                    ? [{ email: normalizedEmail }]
                    : [])
            ]
        }).select("_id");

        // Check existing user/admin account
        const existingUser = await User.findOne({
            $or: [
                { phone: normalizedPhone },
                ...(normalizedEmail
                    ? [{ email: normalizedEmail }]
                    : [])
            ]
        }).select("_id");

        if (existingProvider || existingUser) {
            return res.status(409).json({
                success: false,
                message: "Phone number or email already registered."
            });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 12);

        // Create provider
        const provider = await Provider.create({
            name: name.trim(),
            phone: normalizedPhone,
            email: normalizedEmail,
            password: hashedPassword,

            businessName: businessName.trim(),
            businessAddress: businessAddress.trim(),

            location: {
                type: "Point",
                coordinates: [lng, lat]
            },

            verificationStatus: "pending",
            isPhoneVerified: false,
            isActive: false,
            isVerified: false
        });

        return res.status(201).json({
            success: true,
            message: "Registration successful. Awaiting verification and admin approval.",

            provider: {
                id: provider._id,
                name: provider.name,
                phone: provider.phone,
                businessName: provider.businessName,
                verificationStatus: provider.verificationStatus,
                isActive: provider.isActive
            }
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "Phone number or email already registered."
            });
        }

        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: "Invalid registration information."
            });
        }

        console.error("Provider registration error:", error);

        return res.status(500).json({
            success: false,
            message: "Registration failed due to a server error."
        });
    }
};


// LOGIN - USER / PROVIDER / ADMIN
exports.login = async (req, res) => {
    try {
        const { phone, password } = req.body;

        // Validate phone
        if (!validatePhone(phone)) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid phone number."
            });
        }

        // Validate password
        const passwordError = validatePassword(password);

        if (passwordError) {
            return res.status(400).json({
                success: false,
                message: passwordError
            });
        }

        const normalizedPhone = phone.trim();

        // Find user/admin account first
        let account = await User.findOne({
            phone: normalizedPhone
        }).select("+password");

        let accountType = "user";

        // If not found, check provider account
        if (!account) {
            account = await Provider.findOne({
                phone: normalizedPhone
            }).select("+password");

            accountType = "provider";
        }

        // Account not found
        if (!account) {
            return res.status(401).json({
                success: false,
                message: "Invalid phone number or password."
            });
        }

        // Check blocked account
        if (account.isBlocked) {
            return res.status(403).json({
                success: false,
                message: "This account has been blocked."
            });
        }

        // Verify password
        if (
            typeof account.password !== "string" ||
            !(await bcrypt.compare(password, account.password))
        ) {
            return res.status(401).json({
                success: false,
                message: "Invalid phone number or password."
            });
        }

        // Determine account role
        const role = accountType === "provider"
            ? "provider"
            : account.role;

        if (!["admin", "user", "customer", "provider"].includes(role)) {
            return res.status(403).json({
                success: false,
                message: "Account role is not authorized."
            });
        }

        // Generate JWT
        const token = generateToken(
            account._id.toString(),
            role
        );

        return res.status(200).json({
            success: true,
            message: "Login successful.",
            token,

            account: {
                id: account._id,
                name: account.name,
                phone: account.phone,
                role,

                verificationStatus:
                    accountType === "provider"
                        ? account.verificationStatus
                        : undefined,

                isActive:
                    accountType === "provider"
                        ? account.isActive
                        : undefined
            }
        });

    } catch (error) {
        console.error("Login error:", error);

        return res.status(500).json({
            success: false,
            message: "Login failed due to a server error."
        });
    }
};


// GET MY PROFILE
exports.getMyProfile = async (req, res) => {
    try {
        if (!["admin", "user", "customer", "provider"].includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "Unauthorized account role."
            });
        }

        const Model = req.user.role === "provider"
            ? Provider
            : User;

        const account = await Model.findById(req.user.id)
            .select(
                "-password -documents -walletBalance -totalCommissionPaid -totalWalletTopUps"
            );

        if (!account) {
            return res.status(404).json({
                success: false,
                message: "Account not found."
            });
        }

        return res.status(200).json({
            success: true,
            account
        });

    } catch (error) {
        console.error("Get profile error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve account profile."
        });
    }
};
