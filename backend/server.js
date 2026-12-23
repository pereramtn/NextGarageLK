
const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");
const path = require("path");
const multer = require("multer");
const mongoose = require("mongoose");
const helmet = require("helmet");
const http = require("http");
const fs = require("fs");
const crypto = require("crypto");
const { Server } = require("socket.io");

const connectDB = require("./config/db");
const noSqlSanitizeMiddleware = require("./middleware/noSqlSanitizeMiddleware");

// =====================================
// ROUTES
// =====================================

const authRoutes = require("./routes/authRoutes");
const verificationRoutes = require("./routes/verificationRoutes");
const adminRoutes = require("./routes/adminRoutes");
const providerRoutes = require("./routes/providerRoutes");
const providerManagementRoutes = require("./routes/providerManagementRoutes");
const customerRoutes = require("./routes/customerRoutes");
const providerBookingRoutes = require("./routes/providerBookingRoutes");
const walletRoutes = require("./routes/walletRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const payhereRoutes = require("./routes/payhereRoutes");
const chatRoutes = require("./routes/chatRoutes");

const adminNotificationRoutes = require("./routes/adminNotificationRoutes");
const customerNotificationRoutes = require("./routes/customerNotificationRoutes");

// =====================================
// MIDDLEWARE
// =====================================

const {
    generalLimiter
} = require("./middleware/rateLimitMiddleware");

// =====================================
// SERVICES
// =====================================

const {
    startCommissionScheduler
} = require("./services/commissionScheduler");

// =====================================
// SOCKET.IO CHAT
// =====================================

const {
    initializeChatNamespace
} = require("./socket/chatSocket");

// =====================================
// LOAD ENVIRONMENT VARIABLES
// =====================================

dotenv.config();

const app = express();

// =====================================
// SERVER CONFIGURATION
// =====================================

const server = http.createServer(app);

// =====================================
// GUEST TOKEN HELPERS
// =====================================

// Guest booking tokens are stored as SHA-256 hashes
// in MongoDB. The original token is never stored.

const hashGuestToken = (token) => {
    return crypto
        .createHash("sha256")
        .update(token, "utf8")
        .digest("hex");
};

const isValidGuestToken = (token) => {
    return (
        typeof token === "string" &&
        token.length >= 32 &&
        token.length <= 256
    );
};

const compareGuestToken = (providedToken, storedHash) => {
    try {
        if (
            !isValidGuestToken(providedToken) ||
            typeof storedHash !== "string" ||
            !/^[a-f0-9]{64}$/i.test(storedHash)
        ) {
            return false;
        }

        const providedHash = Buffer.from(
            hashGuestToken(providedToken),
            "hex"
        );

        const savedHash = Buffer.from(
            storedHash,
            "hex"
        );

        if (providedHash.length !== savedHash.length) {
            return false;
        }

        return crypto.timingSafeEqual(
            providedHash,
            savedHash
        );

    } catch (error) {
        console.error("Guest token comparison error:", error);
        return false;
    }
};

// =====================================
// FRONTEND CORS CONFIGURATION
// =====================================

const defaultOrigins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000"
];

const allowedOrigins = (
    process.env.CLIENT_URL
        ? process.env.CLIENT_URL.split(",")
        : defaultOrigins
)
    .map(origin => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);

const isOriginAllowed = (origin) => {
    if (!origin) {
        return true;
    }

    const normalizedOrigin = origin.trim().replace(/\/+$/, "");

    return allowedOrigins.includes(normalizedOrigin);
};

const corsOptions = {
    origin: (origin, callback) => {
        if (isOriginAllowed(origin)) {
            return callback(null, true);
        }

        console.warn("CORS blocked origin:", origin);

        return callback(null, false);
    },

    credentials: true,

    methods: [
        "GET",
        "POST",
        "PUT",
        "PATCH",
        "DELETE",
        "OPTIONS"
    ],

    // Guest booking headers included.
    allowedHeaders: [
        "Content-Type",
        "Authorization",
        "x-customer-phone",
        "x-provider-phone",
        "Idempotency-Key",
        "X-Guest-Access-Token"
    ],

    exposedHeaders: [
        "Content-Disposition",
        "Content-Length",
        "Content-Type"
    ],

    optionsSuccessStatus: 204
};

// =====================================
// SOCKET.IO CONFIGURATION
// =====================================

const io = new Server(server, {
    cors: {
        origin: (origin, callback) => {
            if (isOriginAllowed(origin)) {
                return callback(null, true);
            }

            console.warn("Socket.IO CORS blocked origin:", origin);

            return callback(
                new Error("Socket.IO origin not allowed.")
            );
        },

        methods: [
            "GET",
            "POST"
        ],

        credentials: true
    },

    transports: [
        "websocket",
        "polling"
    ]
});

// Make Socket.IO accessible inside Express controllers.
app.set("io", io);

// =====================================
// INITIALIZE AUTHENTICATED CHAT NAMESPACE
// =====================================

// Chat uses /chat namespace.
// Booking tracking uses the default namespace.

initializeChatNamespace(io);

// =====================================
// SOCKET.IO CONNECTION EVENTS
// =====================================

io.on("connection", (socket) => {
    console.log("Socket connected:", socket.id);

    // =================================
    // GUEST JOINS BOOKING TRACKING ROOM
    // =================================

    socket.on("guest:join_booking", async (data, callback) => {
        try {
            const {
                bookingNumber,
                guestAccessToken
            } = data || {};

            if (
                typeof bookingNumber !== "string" ||
                !bookingNumber.trim() ||
                !isValidGuestToken(guestAccessToken)
            ) {
                return callback?.({
                    success: false,
                    message: "Invalid guest booking credentials."
                });
            }

            const Booking = require("./models/Booking");

            const booking = await Booking.findOne({
                bookingNumber: bookingNumber.trim()
            })
                .select("_id bookingNumber +guestAccessTokenHash")
                .lean();

            if (!booking || !booking.guestAccessTokenHash) {
                return callback?.({
                    success: false,
                    message: "Booking not found or access denied."
                });
            }

            const tokenIsValid = compareGuestToken(
                guestAccessToken,
                booking.guestAccessTokenHash
            );

            if (!tokenIsValid) {
                return callback?.({
                    success: false,
                    message: "Invalid guest booking access token."
                });
            }

            const room = `booking:${booking._id}`;

            await socket.join(room);

            return callback?.({
                success: true,
                message: "Successfully joined guest booking tracking room."
            });

        } catch (error) {
            console.error(
                "Guest socket room error:",
                error
            );

            return callback?.({
                success: false,
                message: "Unable to join booking tracking room."
            });
        }
    });

    // =================================
    // GUEST LEAVES BOOKING TRACKING ROOM
    // =================================

    socket.on("guest:leave_booking", async (data) => {
        try {
            const {
                bookingNumber,
                guestAccessToken
            } = data || {};

            if (
                typeof bookingNumber !== "string" ||
                !bookingNumber.trim() ||
                !isValidGuestToken(guestAccessToken)
            ) {
                return;
            }

            const Booking = require("./models/Booking");

            const booking = await Booking.findOne({
                bookingNumber: bookingNumber.trim()
            })
                .select("_id +guestAccessTokenHash")
                .lean();

            if (!booking || !booking.guestAccessTokenHash) {
                return;
            }

            const tokenIsValid = compareGuestToken(
                guestAccessToken,
                booking.guestAccessTokenHash
            );

            if (!tokenIsValid) {
                return;
            }

            await socket.leave(`booking:${booking._id}`);

        } catch (error) {
            console.error(
                "Guest leave booking room error:",
                error
            );
        }
    });

    // =================================
    // EXISTING CUSTOMER JOINS BOOKING ROOM
    // =================================

    // Kept for compatibility with the existing
    // registered-customer frontend implementation.

    socket.on("customer:join_booking", async (data, callback) => {
        try {
            const {
                bookingNumber,
                customerPhone
            } = data || {};

            if (
                typeof bookingNumber !== "string" ||
                !bookingNumber.trim() ||
                typeof customerPhone !== "string" ||
                !/^[0-9+\-\s()]{7,20}$/.test(customerPhone.trim())
            ) {
                return callback?.({
                    success: false,
                    message: "Invalid booking details."
                });
            }

            const Booking = require("./models/Booking");

            const booking = await Booking.findOne({
                bookingNumber: bookingNumber.trim(),
                customerPhone: customerPhone.trim()
            }).select("_id bookingNumber customerPhone");

            if (!booking) {
                return callback?.({
                    success: false,
                    message: "Booking not found or access denied."
                });
            }

            const room = `booking:${booking._id}`;

            await socket.join(room);

            return callback?.({
                success: true,
                message: "Joined booking tracking room."
            });

        } catch (error) {
            console.error(
                "Customer socket room error:",
                error
            );

            return callback?.({
                success: false,
                message: "Unable to join tracking room."
            });
        }
    });

    // =================================
    // EXISTING CUSTOMER LEAVES BOOKING ROOM
    // =================================

    socket.on("customer:leave_booking", async (data) => {
        try {
            const {
                bookingNumber,
                customerPhone
            } = data || {};

            if (!bookingNumber || !customerPhone) {
                return;
            }

            const Booking = require("./models/Booking");

            const booking = await Booking.findOne({
                bookingNumber: String(bookingNumber).trim(),
                customerPhone: String(customerPhone).trim()
            }).select("_id");

            if (booking) {
                await socket.leave(`booking:${booking._id}`);
            }

        } catch (error) {
            console.error(
                "Leave booking room error:",
                error
            );
        }
    });

    // =================================
    // DISCONNECT
    // =================================

    socket.on("disconnect", (reason) => {
        console.log(
            "Socket disconnected:",
            socket.id,
            reason
        );
    });
});

// =====================================
// SECURITY HEADERS
// =====================================

app.use(
    helmet({
        crossOriginResourcePolicy: {
            policy: "cross-origin"
        }
    })
);

// =====================================
// CORS MIDDLEWARE
// =====================================

app.use(cors(corsOptions));

app.options(/.*/, cors(corsOptions));

// =====================================
// EXPRESS BODY PARSERS
// =====================================

app.use(express.json({
    limit: "10mb"
}));

app.use(express.urlencoded({
    extended: true,
    limit: "10mb"
}));

// =====================================
// NOSQL INJECTION PROTECTION
// =====================================

app.use(noSqlSanitizeMiddleware);

// =====================================
// GENERAL API RATE LIMITING
// =====================================

app.use(
    "/api",
    generalLimiter
);

// =====================================
// UPLOAD DIRECTORY CONFIGURATION
// =====================================

const uploadsPath = path.join(
    __dirname,
    "uploads"
);

const providerImagesPath = path.join(
    uploadsPath,
    "provider-images"
);

const bookingReceiptsPath = path.join(
    uploadsPath,
    "booking-receipts"
);

// Ensure public directories exist.

[
    providerImagesPath,
    bookingReceiptsPath
].forEach(directory => {
    if (!fs.existsSync(directory)) {
        fs.mkdirSync(directory, {
            recursive: true
        });
    }
});

// =====================================
// PUBLIC PROVIDER IMAGES
// =====================================

app.use(
    "/uploads/provider-images",
    express.static(providerImagesPath, {
        dotfiles: "deny",
        index: false,
        fallthrough: false,

        setHeaders: (res) => {
            res.setHeader(
                "Cross-Origin-Resource-Policy",
                "cross-origin"
            );
        }
    })
);

// =====================================
// PUBLIC BOOKING RECEIPTS
// =====================================

app.use(
    "/uploads/booking-receipts",
    express.static(bookingReceiptsPath, {
        dotfiles: "deny",
        index: false,
        fallthrough: false,

        setHeaders: (res) => {
            res.setHeader(
                "Cross-Origin-Resource-Policy",
                "cross-origin"
            );
        }
    })
);

// =====================================
// API ROUTES
// =====================================

// AUTHENTICATION

app.use(
    "/api/auth",
    authRoutes
);

// PROVIDER VERIFICATION

app.use(
    "/api/verification",
    verificationRoutes
);

// ADMIN

app.use(
    "/api/admin",
    adminRoutes
);

// ADMIN NOTIFICATIONS

app.use(
    "/api/admin/notifications",
    adminNotificationRoutes
);

// PROVIDER

app.use(
    "/api/provider",
    providerRoutes
);

app.use(
    "/api/provider",
    providerManagementRoutes
);

// CUSTOMER

app.use(
    "/api/customer",
    customerRoutes
);

// CUSTOMER NOTIFICATIONS

app.use(
    "/api/customer/notifications",
    customerNotificationRoutes
);

// PROVIDER BOOKINGS

app.use(
    "/api/provider/bookings",
    providerBookingRoutes
);

// PROVIDER WALLET

app.use(
    "/api/provider/wallet",
    walletRoutes
);

// PROVIDER NOTIFICATIONS

app.use(
    "/api/provider/notifications",
    notificationRoutes
);

// PAYHERE

app.use(
    "/api/payhere",
    payhereRoutes
);

// CHAT

app.use(
    "/api/chat",
    chatRoutes
);

// =====================================
// ROOT ROUTE
// =====================================

app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        project: "Next Garage LK",
        message: "Backend API is running successfully!"
    });
});

// =====================================
// HEALTH CHECK
// =====================================

app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        database: "NextGarageLK",
        socketIO: "enabled",
        chatSocket: "enabled",
        guestBookingTracking: "enabled",
        status: "API is healthy"
    });
});

// =====================================
// UNKNOWN ROUTES
// =====================================

app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "Requested resource or API endpoint not found."
    });
});

// =====================================
// GLOBAL ERROR HANDLER
// =====================================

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
            error.message.includes(
                "Only JPG, PNG and WEBP images are allowed"
            ) ||
            error.message.includes(
                "Only valid JPG, PNG and PDF files are allowed"
            )
        )
    ) {
        statusCode = 400;
        message = error.message;
    }

    // INVALID MONGODB OBJECT ID

    else if (
        error instanceof mongoose.Error.CastError
    ) {
        statusCode = 400;
        message = "Invalid resource ID.";
    }

    // DUPLICATE MONGODB RECORD

    else if (error.code === 11000) {
        statusCode = 409;
        message = "A record with this information already exists.";
    }

    // MONGODB VALIDATION ERROR

    else if (
        error instanceof mongoose.Error.ValidationError
    ) {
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

// =====================================
// START SERVER AFTER DATABASE CONNECTION
// =====================================

const startServer = async () => {
    try {
        await connectDB();

        // START WEEKLY COMMISSION SCHEDULER

        startCommissionScheduler();

        const PORT = process.env.PORT || 5000;

        server.listen(PORT, () => {
            console.log(
                `Next Garage LK running on port ${PORT}`
            );

            console.log(
                "Socket.IO server is ready."
            );

            console.log(
                "Chat Socket.IO namespace: /chat"
            );

            console.log(
                "Guest booking tracking is enabled."
            );

            console.log(
                "MongoDB connection is ready."
            );

            console.log(
                "Allowed frontend origins:",
                allowedOrigins
            );

            console.log(
                "Allowed custom request headers:",
                corsOptions.allowedHeaders
            );

            console.log(
                "Public provider images:",
                "/uploads/provider-images"
            );

            console.log(
                "Public booking receipts:",
                "/uploads/booking-receipts"
            );
        });

    } catch (error) {
        console.error(
            "Server startup failed:",
            error
        );

        process.exit(1);
    }
};

startServer();
