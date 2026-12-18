
const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");
const path = require("path");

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

const {
    customerProtect
} = require("./middleware/customerAuthMiddleware");

// Load environment variables
dotenv.config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve provider profile and garage images only
const providerImagesPath = path.join(
    __dirname,
    "uploads",
    "provider-images"
);

app.use(
    "/uploads/provider-images",
    express.static(providerImagesPath, {
        dotfiles: "deny",
        index: false,
        fallthrough: false
    })
);

// Authentication routes
app.use("/api/auth", authRoutes);

// Provider verification routes
app.use("/api/verification", verificationRoutes);

// Admin routes
app.use("/api/admin", adminRoutes);

// Provider routes
app.use("/api/provider", providerRoutes);
app.use("/api/provider", providerManagementRoutes);

// Customer routes
app.use("/api/customer", customerRoutes);

// Provider booking routes
app.use("/api/provider/bookings", providerBookingRoutes);

// Provider wallet routes
app.use("/api/provider/wallet", walletRoutes);

// Provider notification routes
app.use("/api/provider/notifications", notificationRoutes);

// Customer OTP routes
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

// Handle 404 routes
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "Requested resource or API endpoint not found."
    });
});

// Global error handler
app.use((error, req, res, next) => {
    console.error("Server error:", error);

    if (error instanceof require("multer").MulterError) {
        return res.status(400).json({
            success: false,
            message: error.message
        });
    }

    return res.status(error.status || 500).json({
        success: false,
        message: error.message || "Internal server error."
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
