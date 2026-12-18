
const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");

const connectDB = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const verificationRoutes = require("./routes/verificationRoutes");
const adminRoutes = require("./routes/adminRoutes");
const providerRoutes = require("./routes/providerRoutes");
const providerManagementRoutes = require("./routes/providerManagementRoutes");
const customerRoutes = require("./routes/customerRoutes");
const providerBookingRoutes = require("./routes/providerBookingRoutes");
const walletRoutes = require("./routes/walletRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const customerOTPRoutes = require("./routes/customerOTPRoutes");
const { customerProtect } = require("./middleware/customerAuthMiddleware");


// Load environment variables
dotenv.config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api/auth", authRoutes);
app.use("/api/verification", verificationRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/provider", providerRoutes);
app.use("/api/provider", providerManagementRoutes);
app.use("/api/customer", customerRoutes);
app.use("/api/provider/bookings", providerBookingRoutes);
app.use("/api/provider/wallet", walletRoutes);
app.use("/api/provider/notifications", notificationRoutes);
app.use("/api/customer/otp", customerOTPRoutes);


// Test route for customer authentication
app.get(
    "/api/customer/auth-test",
    customerProtect,
    (req, res) => {
        res.status(200).json({
            success: true,
            message: "Customer authentication successful.",
            customer: req.customer
        });
    }
);

// Test route
app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        project: "Next Garage LK",
        message: "Backend API is running successfully!"
    });
});

// Health check
app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        database: "NextGarageLK",
        status: "API is healthy"
    });
});

// Start server after database connection
const startServer = async () => {
    try {
        await connectDB();

        const PORT = process.env.PORT || 5000;

        app.listen(PORT, () => {
            console.log(
                `Next Garage LK running on port ${PORT}`
            );
        });

    } catch (error) {
        console.error("Server startup failed:", error);
        process.exit(1);
    }
};

startServer();
