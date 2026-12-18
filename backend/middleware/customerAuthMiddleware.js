
const jwt = require("jsonwebtoken");

const customerProtect = (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        // Check Authorization header
        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Access denied. Customer authentication required."
            });
        }

        const token = authHeader.split(" ")[1];

        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Authentication token is missing."
            });
        }

        if (!process.env.JWT_SECRET) {
    return res.status(500).json({
        success: false,
        message: "Authentication configuration error."
    });
} 
        // Verify JWT
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET,
            {
                algorithms: ["HS256"]
            }
        );

        // Check customer role
        if (
            decoded.role !== "customer" ||
            typeof decoded.id !== "string" ||
            !decoded.id.trim()
        ) {
            return res.status(403).json({
                success: false,
                message: "Access denied. Customer authentication required."
            });
        }

        // Attach authenticated customer information
        req.customer = {
            phone: decoded.id,
            role: "customer"
        };

        next();

    } catch (error) {

        if (error.name === "TokenExpiredError") {
            return res.status(401).json({
                success: false,
                message: "Customer session has expired. Please verify your phone number again."
            });
        }

        return res.status(401).json({
            success: false,
            message: "Invalid customer authentication token."
        });
    }
};

module.exports = {
    customerProtect
};
