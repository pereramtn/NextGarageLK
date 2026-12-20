
const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");
const path = require("path");
const multer = require("multer");
const mongoose = require("mongoose");
const helmet = require("helmet");

const connectDB = require("./config/db");
const noSqlSanitizeMiddleware = require("./middleware/noSqlSanitizeMiddleware");

// ROUTES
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

// MIDDLEWARE
const {
    customerProtect
} = require("./middleware/customerAuthMiddleware");

const {
    generalLimiter
} = require("./middleware/rateLimitMiddleware");

// LOAD ENVIRONMENT VARIABLES
dotenv.config();

const app = express();

// SECURITY HEADERS
app.use(helmet());

// GENERAL MIDDLEWARE
app.use(cors());

app.use(express.json({
    limit: "10mb"
}));

app.use(express.urlencoded({
    extended: true,
    limit: "10mb"
}));

// NOSQL INJECTION PROTECTION
app.use(noSqlSanitizeMiddleware);

// GENERAL API RATE LIMITING
app.use("/api", generalLimiter);

// PUBLIC PROVIDER IMAGES ONLY
// Verification documents inside uploads/ remain private.
const providerImagesPath = path.join(
    __dirname,
    "uploads",
    "provider-images"
);

const {
    startCommissionScheduler
} = require("./services/commissionScheduler");

app.use(
    "/uploads/provider-images",
    express.static(providerImagesPath, {
        dotfiles: "deny",
        index: false,
        fallthrough: false
    })
);



// AUTHENTICATION ROUTES
app.use("/api/auth", authRoutes);

// PROVIDER VERIFICATION ROUTES
app.use("/api/verification", verificationRoutes);

// ADMIN ROUTES
app.use("/api/admin", adminRoutes);

// PROVIDER ROUTES
app.use("/api/provider", providerRoutes);
app.use("/api/provider", providerManagementRoutes);

// CUSTOMER ROUTES
app.use("/api/customer", customerRoutes);

// PROVIDER BOOKING ROUTES
app.use("/api/provider/bookings", providerBookingRoutes);

// PROVIDER WALLET ROUTES
app.use("/api/provider/wallet", walletRoutes);

// PROVIDER NOTIFICATION ROUTES
app.use("/api/provider/notifications", notificationRoutes);

// CUSTOMER OTP ROUTES
app.use("/api/customer/otp", customerOTPRoutes);

// CUSTOMER AUTHENTICATION TEST ROUTE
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

// ROOT ROUTE
app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        project: "Next Garage LK",
        message: "Backend API is running successfully!"
    });
});

// HEALTH CHECK
app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        database: "NextGarageLK",
        status: "API is healthy"
    });
});

// UNKNOWN ROUTES
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "Requested resource or API endpoint not found."
    });
});

// GLOBAL ERROR HANDLER
app.use((error, req, res, next) => {

    console.error("Server error:", error);

    if (res.headersSent) {
        return next(error);
    }

    let statusCode = 500;
    let message = "Internal server error.";

    // MULTER ERRORS
    if (error instanceof multer.MulterError) {
        statusCode = 400;
        message = error.message;
    }

    // INVALID IMAGE OR DOCUMENT TYPES
    else if (
        error.message &&
        (
            error.message.includes("Only JPG, PNG and WEBP images are allowed") ||
            error.message.includes("Only valid JPG, PNG and PDF files are allowed")
        )
    ) {
        statusCode = 400;
        message = error.message;
    }

    // INVALID MONGODB OBJECT ID
    else if (error instanceof mongoose.Error.CastError) {
        statusCode = 400;
        message = "Invalid resource ID.";
    }

    // DUPLICATE MONGODB RECORD
    else if (error.code === 11000) {
        statusCode = 409;
        message = "A record with this information already exists.";
    }

    // MONGODB VALIDATION ERROR
    else if (error instanceof mongoose.Error.ValidationError) {
        statusCode = 400;
        message = "Submitted data failed validation.";
    }

    // JWT ERRORS
    else if (
        error.name === "JsonWebTokenError" ||
        error.name === "TokenExpiredError"
    ) {
        statusCode = 401;
        message = "Invalid or expired authentication token.";
    }

    // EXPLICIT CLIENT ERRORS
    else if (
        Number.isInteger(error.status) &&
        error.status >= 400 &&
        error.status < 500
    ) {
        statusCode = error.status;
        message = error.message || "Request could not be processed.";
    }

    // DEVELOPMENT ERROR DETAILS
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

// START SERVER AFTER DATABASE CONNECTION
const startServer = async () => {
    try {
        await connectDB();

        // START WEEKLY COMMISSION SCHEDULER
        startCommissionScheduler();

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
