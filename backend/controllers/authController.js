
const bcrypt = require("bcryptjs");

const User = require("../models/User");
const Provider = require("../models/Provider");

const generateToken = require("../utils/generateToken");

// =====================================
// PASSWORD VALIDATION
// =====================================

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

// =====================================
// PHONE VALIDATION
// =====================================

const validatePhone = (phone) => {
    return (
        typeof phone === "string" &&
        phone.trim().length <= 20 &&
        /^[0-9+\-\s()]{7,20}$/.test(phone.trim())
    );
};

// =====================================
// EMAIL VALIDATION (REQUIRED)
// =====================================

const validateEmail = (email) => {
    if (
        typeof email !== "string" ||
        !email.trim() ||
        email.trim().length > 254
    ) {
        return {
            valid: false
        };
    }

    const normalizedEmail = email.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        return {
            valid: false
        };
    }

    return {
        valid: true,
        value: normalizedEmail
    };
};

// =====================================
// CHECK DUPLICATE PHONE / EMAIL
// =====================================

const isAccountAlreadyRegistered = async (phone, email) => {
    const conditions = [{ phone }];

    if (email) {
        conditions.push({ email });
    }

    const [existingUser, existingProvider] = await Promise.all([
        User.findOne({ $or: conditions }).select("_id"),
        Provider.findOne({ $or: conditions }).select("_id")
    ]);

    return Boolean(existingUser || existingProvider);
};

// =====================================
// CUSTOMER REGISTRATION
// =====================================

exports.registerCustomer = async (req, res) => {
    try {
        const { name, phone, email, password } = req.body;

        if (
            typeof name !== "string" ||
            !name.trim() ||
            name.trim().length > 100 ||
            !validatePhone(phone)
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid name and phone number."
            });
        }

        const emailValidation = validateEmail(email);

        if (!emailValidation.valid) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid email address."
            });
        }

        const passwordError = validatePassword(password);

        if (passwordError) {
            return res.status(400).json({
                success: false,
                message: passwordError
            });
        }

        const normalizedPhone = phone.trim();
        const normalizedEmail = emailValidation.value;

        const alreadyRegistered = await isAccountAlreadyRegistered(
            normalizedPhone,
            normalizedEmail
        );

        if (alreadyRegistered) {
            return res.status(409).json({
                success: false,
                message: "Phone number or email already registered."
            });
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        const customer = await User.create({
            name: name.trim(),
            phone: normalizedPhone,
            email: normalizedEmail,
            password: hashedPassword,
            role: "customer",
            isPhoneVerified: false,
            isBlocked: false
        });

        return res.status(201).json({
            success: true,
            message: "Customer registration successful. Please log in.",
            account: {
                id: customer._id,
                name: customer.name,
                phone: customer.phone,
                email: customer.email,
                role: customer.role,
                isPhoneVerified: customer.isPhoneVerified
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

        console.error("Customer registration error:", error);

        return res.status(500).json({
            success: false,
            message: "Customer registration failed due to a server error."
        });
    }
};

// =====================================
// PROVIDER REGISTRATION
// BASIC ACCOUNT ONLY
// =====================================

exports.registerProvider = async (req, res) => {
    try {
        const { name, phone, email, password } = req.body;

        if (
            typeof name !== "string" ||
            !name.trim() ||
            name.trim().length > 100 ||
            !validatePhone(phone)
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid name and phone number."
            });
        }

        const emailValidation = validateEmail(email);

        if (!emailValidation.valid) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid email address."
            });
        }

        const passwordError = validatePassword(password);

        if (passwordError) {
            return res.status(400).json({
                success: false,
                message: passwordError
            });
        }

        const normalizedPhone = phone.trim();
        const normalizedEmail = emailValidation.value;

        const alreadyRegistered = await isAccountAlreadyRegistered(
            normalizedPhone,
            normalizedEmail
        );

        if (alreadyRegistered) {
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

            // Business details will be submitted later
            businessDetailsStatus: "incomplete",

            verificationStatus: "pending",
            documentStatus: "not_submitted",
            isPhoneVerified: false,
            isActive: false,
            isVerified: false,
            isBlocked: false
        });

        return res.status(201).json({
            success: true,
            message: "Provider registration successful. Please log in and complete your business details.",

            provider: {
                id: provider._id,
                name: provider.name,
                phone: provider.phone,
                email: provider.email,
                role: provider.role,
                businessDetailsStatus: provider.businessDetailsStatus,
                verificationStatus: provider.verificationStatus,
                documentStatus: provider.documentStatus,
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
            message: "Provider registration failed due to a server error."
        });
    }
};

// =====================================
// LOGIN - ADMIN / PROVIDER / CUSTOMER
// ADMIN: USERNAME + PASSWORD
// CUSTOMER / PROVIDER: PHONE + PASSWORD
// =====================================

exports.login = async (req, res) => {
    try {
        const { username, phone, password } = req.body;

        const passwordError = validatePassword(password);

        if (passwordError) {
            return res.status(400).json({
                success: false,
                message: passwordError
            });
        }

        let account = null;
        let role = null;

        // ADMIN LOGIN
        if (typeof username === "string" && username.trim()) {
            const normalizedUsername = username.trim();

            if (
                normalizedUsername.length > 50 ||
                !/^[a-zA-Z0-9_.-]+$/.test(normalizedUsername)
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Please provide a valid admin username."
                });
            }

            account = await User.findOne({
                username: normalizedUsername,
                role: "admin"
            }).select("+password");

            role = account ? "admin" : null;

        } else {
            // CUSTOMER / PROVIDER LOGIN
            if (!validatePhone(phone)) {
                return res.status(400).json({
                    success: false,
                    message: "Please provide a valid phone number."
                });
            }

            const normalizedPhone = phone.trim();

            account = await User.findOne({
                phone: normalizedPhone,
                role: "customer"
            }).select("+password");

            if (account) {
                role = "customer";
            }

            if (!account) {
                account = await Provider.findOne({
                    phone: normalizedPhone
                }).select("+password");

                if (account) {
                    role = "provider";
                }
            }
        }

        if (!account) {
            return res.status(401).json({
                success: false,
                message: "Invalid login credentials."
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
                message: "Invalid login credentials."
            });
        }

        // Customer token uses phone because customerProtect
        // expects decoded.id to contain the customer phone number.
        const tokenId = role === "customer"
            ? account.phone
            : account._id.toString();

        const token = generateToken(tokenId, role);

        return res.status(200).json({
            success: true,
            message: "Login successful.",
            token,

            account: {
                id: account._id,
                name: account.name,
                phone: account.phone,
                email: account.email,
                role,

                ...(role === "customer" && {
                    isPhoneVerified: account.isPhoneVerified
                }),

                ...(role === "provider" && {
                    businessName: account.businessName,
                    businessDetailsStatus: account.businessDetailsStatus,
                    verificationStatus: account.verificationStatus,
                    documentStatus: account.documentStatus,
                    isPhoneVerified: account.isPhoneVerified,
                    isVerified: account.isVerified,
                    isActive: account.isActive,
                    adminAccessStatus: account.adminAccessStatus
                })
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

        const isProvider = req.user.role === "provider";
        const isCustomer = req.user.role === "customer";

        const Model = isProvider ? Provider : User;

        // Customer JWT ID contains phone number, not MongoDB _id
        const accountQuery = isCustomer
            ? Model.findOne({ phone: req.user.id })
            : Model.findById(req.user.id);

        const account = await accountQuery.select(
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

// GET ALL CUSTOMERS WITH SEARCH & FILTER

exports.getAllCustomers = async (req, res) => {
    try {
        const { search, status } = req.query;

        const filter = {
            role: "customer"
        };

        if (search && search.trim()) {
            const searchRegex = new RegExp(
                search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
                "i"
            );

            filter.$or = [
                { name: searchRegex },
                { phone: searchRegex },
                { email: searchRegex }
            ];
        }

        if (status === "active") {
            filter.isBlocked = false;
        } else if (status === "blocked") {
            filter.isBlocked = true;
        }

        const customers = await User.find(filter)
            .select("-password")
            .sort({ createdAt: -1 })
            .limit(200);

        return res.status(200).json({
            success: true,
            count: customers.length,
            customers
        });

    } catch (error) {
        console.error("Get all customers error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve customers."
        });
    }
};


// GET SINGLE CUSTOMER DETAILS

exports.getCustomerDetails = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid customer ID."
            });
        }

        const customer = await User.findOne({
            _id: id,
            role: "customer"
        }).select("-password");

        if (!customer) {
            return res.status(404).json({
                success: false,
                message: "Customer not found."
            });
        }

        return res.status(200).json({
            success: true,
            customer
        });

    } catch (error) {
        console.error("Get customer details error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve customer details."
        });
    }
};


// BLOCK CUSTOMER

exports.blockCustomer = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid customer ID."
            });
        }

        const customer = await User.findOne({
            _id: id,
            role: "customer"
        });

        if (!customer) {
            return res.status(404).json({
                success: false,
                message: "Customer not found."
            });
        }

        if (customer.isBlocked) {
            return res.status(400).json({
                success: false,
                message: "Customer is already blocked."
            });
        }

        customer.isBlocked = true;
        await customer.save();

        return res.status(200).json({
            success: true,
            message: "Customer blocked successfully.",
            customer: {
                id: customer._id,
                name: customer.name,
                isBlocked: customer.isBlocked
            }
        });

    } catch (error) {
        console.error("Block customer error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to block customer."
        });
    }
};


// UNBLOCK CUSTOMER

exports.unblockCustomer = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid customer ID."
            });
        }

        const customer = await User.findOne({
            _id: id,
            role: "customer"
        });

        if (!customer) {
            return res.status(404).json({
                success: false,
                message: "Customer not found."
            });
        }

        if (!customer.isBlocked) {
            return res.status(400).json({
                success: false,
                message: "Customer is not blocked."
            });
        }

        customer.isBlocked = false;
        await customer.save();

        return res.status(200).json({
            success: true,
            message: "Customer unblocked successfully.",
            customer: {
                id: customer._id,
                name: customer.name,
                isBlocked: customer.isBlocked
            }
        });

    } catch (error) {
        console.error("Unblock customer error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to unblock customer."
        });
    }
};

