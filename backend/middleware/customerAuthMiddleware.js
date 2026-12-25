
const CUSTOMER_PHONE_REGEX = /^[0-9+\-\s()]{7,20}$/;

const customerProtect = (req, res, next) => {
    try {
        // Read customer phone from request body, query, or header.
        const customerPhone =
            req.body?.customerPhone ||
            req.body?.phone ||
            req.query?.customerPhone ||
            req.query?.phone ||
            req.headers["x-customer-phone"];

        if (
            typeof customerPhone !== "string" ||
            !CUSTOMER_PHONE_REGEX.test(customerPhone.trim())
        ) {
            return res.status(400).json({
                success: false,
                message: "A valid customer phone number is required."
            });
        }

        // Booking number can be supplied for booking-specific requests.
        const bookingNumber =
            req.body?.bookingNumber ||
            req.query?.bookingNumber ||
            null;

        req.customer = {
            phone: customerPhone.trim(),
            bookingNumber,
            role: "customer"
        };

        next();

    } catch (error) {
        console.error("Customer identification error:", error);

        return res.status(400).json({
            success: false,
            message: "Unable to identify customer."
        });
    }
};

module.exports = {
    customerProtect
};
