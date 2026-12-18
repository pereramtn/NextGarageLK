
const dotenv = require("dotenv");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const User = require("../models/User");

dotenv.config();

const createAdmin = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);

        console.log("MongoDB connected.");

        if (
            !process.env.ADMIN_PASSWORD ||
            !process.env.ADMIN_PHONE ||
            !process.env.ADMIN_EMAIL
        ) {
            throw new Error("Admin environment variables are missing.");
        }

        const phone = process.env.ADMIN_PHONE.trim();

        const hashedPassword = await bcrypt.hash(
            process.env.ADMIN_PASSWORD,
            12
        );

        const existingAdmin = await User.findOne({
            role: "admin"
        });

        if (existingAdmin) {
            existingAdmin.name = "Next Garage Admin";
            existingAdmin.phone = phone;
            existingAdmin.email = process.env.ADMIN_EMAIL.trim().toLowerCase();
            existingAdmin.password = hashedPassword;
            existingAdmin.isPhoneVerified = true;

            await existingAdmin.save();

            console.log("Existing admin account updated successfully.");
        } else {
            await User.create({
                name: "Next Garage Admin",
                phone,
                email: process.env.ADMIN_EMAIL.trim().toLowerCase(),
                password: hashedPassword,
                role: "admin",
                isPhoneVerified: true
            });

            console.log("Admin account created successfully.");
        }

    } catch (error) {
        console.error("Admin setup failed:", error.message);

    } finally {
        await mongoose.disconnect();
        process.exit(0);
    }
};

createAdmin();
