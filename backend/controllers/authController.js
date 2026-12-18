
const bcrypt = require("bcryptjs");

const User = require("../models/User");
const Provider = require("../models/Provider");

const generateToken = require("../utils/generateToken");

// Password validation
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

        if (
            typeof name !== "string" ||
            typeof phone !== "string" ||
            typeof businessName !== "string" ||
            typeof businessAddress !== "string" ||
            !name.trim() ||
            !phone.trim() ||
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

        const passwordError = validatePassword(password);

        if (passwordError) {
            return res.status(400).json({
                success: false,
                message: passwordError
            });
        }

        if (name.trim().length > 100 ||
            phone.trim().length > 20 ||
            businessName.trim().length > 150 ||
            businessAddress.trim().length > 250) {
            return res.status(400).json({
                success: false,
                message: "One or more fields exceed the allowed length."
            });
        }

        const normalizedPhone = phone.trim();
        const normalizedEmail =
            typeof email === "string" && email.trim()
                ? email.trim().toLowerCase()
                : undefined;

        if (
            normalizedEmail &&
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid email address."
            });
        }

        const lng = Number(longitude);
        const lat = Number(latitude);

        if (
            !Number.isFinite(lng) ||
            !Number.isFinite(lat) ||
            lng < -180 || lng > 180 ||
            lat < -90 || lat > 90
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid location coordinates."
            });
        }

        const existingProvider = await Provider.findOne({
            $or: [
                { phone: normalizedPhone },
                ...(normalizedEmail
                    ? [{ email: normalizedEmail }]
                    : [])
            ]
        });

        const existingUser = await User.findOne({
            $or: [
                { phone: normalizedPhone },
                ...(normalizedEmail
                    ? [{ email: normalizedEmail }]
                    : [])
            ]
        });

        if (existingProvider || existingUser) {
            return res.status(409).json({
                success: false,
                message: "Phone number or email already registered."
            });
        }

        const hashedPassword = await bcrypt.hash(password, 12);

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


// LOGIN - CUSTOMER / PROVIDER / ADMIN
exports.login = async (req, res) => {
    try {
        const { phone, password } = req.body;

        if (
            typeof phone !== "string" ||
            !phone.trim() ||
            typeof password !== "string" ||
            !password
        ) {
            return res.status(400).json({
                success: false,
                message: "Phone and password are required."
            });
        }

        if (phone.trim().length > 20) {
            return res.status(400).json({
                success: false,
                message: "Invalid login information."
            });
        }

        const normalizedPhone = phone.trim();

        let account = await User.findOne({
            phone: normalizedPhone
        }).select("+password");

        let accountType = "user";

        if (!account) {
            account = await Provider.findOne({
                phone: normalizedPhone
            }).select("+password");

            accountType = "provider";
        }

        if (!account) {
            return res.status(401).json({
                success: false,
                message: "Invalid phone number or password."
            });
        }

        if (account.isBlocked) {
            return res.status(403).json({
                success: false,
                message: "This account has been blocked."
            });
        }

        if (
            typeof account.password !== "string" ||
            !(await bcrypt.compare(password, account.password))
        ) {
            return res.status(401).json({
                success: false,
                message: "Invalid phone number or password."
            });
        }

        const role = accountType === "provider"
            ? "provider"
            : account.role;

        const token = generateToken(account._id, role);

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
        const Model = req.user.role === "provider"
            ? Provider
            : User;

        const account = await Model.findById(req.user.id)
            .select("-password");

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
