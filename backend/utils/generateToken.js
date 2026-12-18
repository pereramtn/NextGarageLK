
const jwt = require("jsonwebtoken");

const generateToken = (id, role) => {
    if (!process.env.JWT_SECRET) {
        throw new Error("JWT_SECRET is not configured.");
    }

    if (!id || !role) {
        throw new Error("User ID and role are required to generate a token.");
    }

    return jwt.sign(
        {
            id: id,
            role: role
        },
        process.env.JWT_SECRET,
        {
            expiresIn: "7d",
            algorithm: "HS256"
        }
    );
};

module.exports = generateToken;
