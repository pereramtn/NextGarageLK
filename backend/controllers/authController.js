
const bcrypt = require("bcryptjs");

const User = require("../models/User");
const Provider = require("../models/Provider");

const generateToken = require("../utils/generateToken");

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
            !name || !phone || !password ||
            !businessName || !businessAddress ||
            longitude === undefined || latitude === undefined
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide all required fields."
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

        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must contain at least 8 characters."
            });
        }

        const existingProvider = await Provider.findOne({
            $or: [
                { phone },
                ...(email ? [{ email: email.toLowerCase() }] : [])
            ]
        });

        const existingUser = await User.findOne({
            $or: [
                { phone },
                ...(email ? [{ email: email.toLowerCase() }] : [])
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
            name,
            phone,
            email: email ? email.toLowerCase() : undefined,
            password: hashedPassword,
            businessName,
            businessAddress,
            location: {
                type: "Point",
                coordinates: [lng, lat]
            },
            verificationStatus: "pending",
            isPhoneVerified: false,
            isActive: false,
            isVerified: false
        });

        res.status(201).json({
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
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};


// LOGIN - CUSTOMER / PROVIDER / ADMIN

exports.login = async (req, res) => {
    try {
        const { phone, password } = req.body;

        if (!phone || !password) {
            return res.status(400).json({
                success: false,
                message: "Phone and password are required."
            });
        }

        let account = await User.findOne({ phone })
            .select("+password");

        let accountType = "user";

        if (!account) {
            account = await Provider.findOne({ phone })
                .select("+password");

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

        const passwordMatch = await bcrypt.compare(
            password,
            account.password
        );

        if (!passwordMatch) {
            return res.status(401).json({
                success: false,
                message: "Invalid phone number or password."
            });
        }

        const role = accountType === "provider"
            ? "provider"
            : account.role;

        const token = generateToken(account._id, role);

        res.status(200).json({
            success: true,
            message: "Login successful.",
            token,
            account: {
                id: account._id,
                name: account.name,
                phone: account.phone,
                role: role,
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
        res.status(500).json({
            success: false,
            message: error.message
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

        res.status(200).json({
            success: true,
            account
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};
