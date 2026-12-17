
const dotenv = require("dotenv");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const User = require("../models/User");

dotenv.config();

const createAdmin = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);

        const existingAdmin = await User.findOne({
            role: "admin"
        });

        if (existingAdmin) {
            console.log("An admin account already exists.");
            return;
        }

        const hashedPassword = await bcrypt.hash(
            process.env.ADMIN_PASSWORD,
            12
        );

        await User.create({
            name: "Next Garage Admin",
            phone: process.env.ADMIN_PHONE,
            email: process.env.ADMIN_EMAIL,
            password: hashedPassword,
            role: "admin",
            isPhoneVerified: true
        });

        console.log("Admin account created successfully.");

    } catch (error) {
        console.error("Admin creation failed:", error.message);

    } finally {
        await mongoose.disconnect();
    }
};

if (
    !process.env.ADMIN_PASSWORD ||
    !process.env.ADMIN_PHONE ||
    !process.env.ADMIN_EMAIL
) {
    console.error("Admin environment variables are required.");
    process.exit(1);
}

createAdmin();
