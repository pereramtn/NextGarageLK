
const dotenv = require("dotenv");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const User = require("../models/User");

dotenv.config();

const createAdmin = async () => {
    let exitCode = 0;

    try {
        // Validate environment variables
        const {
            MONGO_URI,
            ADMIN_PASSWORD,
            ADMIN_PHONE,
            ADMIN_EMAIL
        } = process.env;

        if (
            !MONGO_URI ||
            !ADMIN_PASSWORD ||
            !ADMIN_PHONE ||
            !ADMIN_EMAIL
        ) {
            throw new Error(
                "Required admin environment variables are missing."
            );
        }

        const phone = ADMIN_PHONE.trim();
        const email = ADMIN_EMAIL.trim().toLowerCase();

        // Validate password
        if (
            Buffer.byteLength(ADMIN_PASSWORD, "utf8") < 8 ||
            Buffer.byteLength(ADMIN_PASSWORD, "utf8") > 72
        ) {
            throw new Error(
                "Admin password must be between 8 and 72 UTF-8 bytes."
            );
        }

        // Validate phone
        if (!/^[0-9+\-\s()]{7,20}$/.test(phone)) {
            throw new Error("Invalid admin phone number.");
        }

        // Validate email
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailRegex.test(email)) {
            throw new Error("Invalid admin email address.");
        }

        await mongoose.connect(MONGO_URI);

        console.log("MongoDB connected.");

        // Check whether an admin already exists
        const existingAdmin = await User.findOne({
            role: "admin"
        });

        if (existingAdmin) {
            console.log(
                "An admin account already exists. No changes were made."
            );
            return;
        }

        // Check duplicate phone or email
        const existingAccount = await User.findOne({
            $or: [
                { phone },
                { email }
            ]
        });

        if (existingAccount) {
            throw new Error(
                "Phone number or email already belongs to another account."
            );
        }

        const hashedPassword = await bcrypt.hash(
            ADMIN_PASSWORD,
            12
        );

        await User.create({
            name: "Next Garage Admin",
            phone,
            email,
            password: hashedPassword,
            role: "admin",
            isPhoneVerified: true
        });

        console.log("Admin account created successfully.");

    } catch (error) {
        exitCode = 1;

        console.error(
            "Admin setup failed:",
            error.message
        );

    } finally {
        if (mongoose.connection.readyState !== 0) {
            await mongoose.disconnect();
        }

        process.exitCode = exitCode;
    }
};

createAdmin();
