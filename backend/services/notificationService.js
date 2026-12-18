
const Notification = require("../models/Notification");

// Create a provider notification
const notifyProvider = async ({
    providerId,
    bookingId,
    title,
    message,
    type
}) => {
    try {
        return await Notification.create({
            recipientRole: "provider",
            recipientId: providerId,
            booking: bookingId,
            title,
            message,
            type
        });
    } catch (error) {
        console.error("Provider notification error:", error.message);
        return null;
    }
};


// Create a customer notification
const notifyCustomer = async ({
    customerPhone,
    bookingId,
    title,
    message,
    type
}) => {
    try {
        return await Notification.create({
            recipientRole: "customer",
            customerPhone,
            booking: bookingId,
            title,
            message,
            type
        });
    } catch (error) {
        console.error("Customer notification error:", error.message);
        return null;
    }
};


module.exports = {
    notifyProvider,
    notifyCustomer
};
