
const jwt = require("jsonwebtoken");

const customerProtect = (req, res, next) => {
    try {
        let token;

        if (
            req.headers.authorization &&
            req.headers.authorization.startsWith("Bearer ")
        ) {
            token = req.headers.authorization.split(" ")[1];
        }

        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Access denied. Customer authentication required."
            });
        }

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        // Only customer tokens are allowed
        if (decoded.role !== "customer" || !decoded.id) {
            return res.status(403).json({
                success: false,
                message: "Access denied. Customer account required."
            });
        }

        req.customer = {
            phone: decoded.id,
            role: decoded.role
        };

        next();

    } catch (error) {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired customer token."
        });
    }
};

module.exports = {
    customerProtect
};
