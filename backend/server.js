
const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");
const path = require("path");
const multer = require("multer");
const mongoose = require("mongoose");
const helmet = require("helmet");

const connectDB = require("./config/db");
const mongoSanitize = require("express-mongo-sanitize");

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

const {
    generalLimiter
} = require("./middleware/rateLimitMiddleware");

// Load environment variables
dotenv.config();

const app = express();

app.use(helmet());

// General middleware
app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({
    extended: true,
    limit: "10mb"
}));

// MongoDB NoSQL injection protection
app.use(mongoSanitize());

// General API rate limiting
app.use("/api", generalLimiter);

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


// Customer authentication test route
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

// Root route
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

// Handle unknown routes
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "Requested resource or API endpoint not found."
    });
});

// Global error handler
app.use((error, req, res, next) => {

    console.error("Server error:", error);

    // If response has already started, delegate to Express
    if (res.headersSent) {
        return next(error);
    }

    let statusCode = 500;
    let message = "Internal server error.";

    // Multer upload errors
    if (error instanceof multer.MulterError) {
        statusCode = 400;
        message = error.message;
    }

    // Invalid image file type
    else if (
        error.message &&
        error.message.includes("Only JPG, PNG and WEBP images are allowed")
    ) {
        statusCode = 400;
        message = error.message;
    }

    // Invalid MongoDB ObjectId
    else if (error instanceof mongoose.Error.CastError) {
        statusCode = 400;
        message = "Invalid resource ID.";
    }

    // MongoDB duplicate key error
    else if (error.code === 11000) {
        statusCode = 409;
        message = "A record with this information already exists.";
    }

    // MongoDB validation error
    else if (error instanceof mongoose.Error.ValidationError) {
        statusCode = 400;
        message = "Submitted data failed validation.";
    }

    // JWT errors
    else if (
        error.name === "JsonWebTokenError" ||
        error.name === "TokenExpiredError"
    ) {
        statusCode = 401;
        message = "Invalid or expired authentication token.";
    }

    // Explicit client errors
    else if (
        Number.isInteger(error.status) &&
        error.status >= 400 &&
        error.status < 500
    ) {
        statusCode = error.status;
        message = error.message || "Request could not be processed.";
    }

    // Development-only debugging details
    if (process.env.NODE_ENV === "development") {
        return res.status(statusCode).json({
            success: false,
            message,
            error: error.message,
            stack: error.stack
        });
    }

    return res.status(statusCode).json({
        success: false,
        message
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
