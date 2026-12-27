
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const User = require("../models/User");
const Provider = require("../models/Provider");
const ChatConversation = require("../models/ChatConversation");

// =====================================
// GET AUTHENTICATED ACCOUNT
// =====================================

const getAuthenticatedAccount = async (decoded) => {

    if (
        !decoded ||
        !decoded.id ||
        !["admin", "customer", "provider"].includes(decoded.role)
    ) {
        throw new Error("Invalid authentication token.");
    }

    let account = null;

    // =================================
    // ADMIN
    // =================================

    if (decoded.role === "admin") {

        account = await User.findOne({
            _id: decoded.id,
            role: "admin",
            isBlocked: false
        }).select("_id name username role isBlocked");
    }

    // =================================
    // CUSTOMER
    // =================================

    else if (decoded.role === "customer") {

        account = await User.findOne({
            phone: decoded.id,
            role: "customer",
            isBlocked: false
        }).select("_id name phone role isBlocked");

    }

    // =================================
    // PROVIDER
    // =================================

    else if (decoded.role === "provider") {

        if (!mongoose.Types.ObjectId.isValid(decoded.id)) {
            throw new Error("Invalid provider ID.");
        }

        account = await Provider.findOne({
            _id: decoded.id,
            isBlocked: false
        }).select("_id name businessName role isBlocked");
    }

    if (!account) {
        throw new Error("Account not found or access denied.");
    }

    return {
        id: decoded.role === "customer"
            ? account.phone
            : account._id.toString(),

        role: decoded.role,

        name:
            decoded.role === "provider"
                ? account.businessName || account.name
                : account.name || account.username || "User"
    };
};

// =====================================
// CHECK CONVERSATION ACCESS
// =====================================

const validateConversationAccess = (conversation, account) => {

    if (!conversation || !account) {
        return false;
    }

    const participants = conversation.participants || [];

    // A valid conversation must contain exactly:
    // One admin + one customer OR one admin + one provider.

    if (participants.length !== 2) {
        return false;
    }

    const admin = participants.find(
        participant => participant.role === "admin"
    );

    const other = participants.find(
        participant =>
            participant.role === "customer" ||
            participant.role === "provider"
    );

    if (!admin || !other) {
        return false;
    }

    if (
        admin.role !== "admin" ||
        !admin.id ||
        !other.id
    ) {
        return false;
    }

    if (
        !(
            (other.role === "customer" &&
                conversation.conversationType === "customer_admin") ||
            (other.role === "provider" &&
                conversation.conversationType === "provider_admin")
        )
    ) {
        return false;
    }

    return participants.some(
        participant =>
            participant.role === account.role &&
            String(participant.id) === String(account.id)
    );
};

// =====================================
// INITIALIZE CHAT SOCKET NAMESPACE
// =====================================

const initializeChatNamespace = (io) => {

    const chatNamespace = io.of("/chat");

    // =================================
    // JWT AUTHENTICATION MIDDLEWARE
    // =================================

    chatNamespace.use(async (socket, next) => {

        try {

            const token = socket.handshake.auth?.token;

            if (
                typeof token !== "string" ||
                !token.trim()
            ) {
                return next(
                    new Error("Authentication token is required.")
                );
            }

            if (!process.env.JWT_SECRET) {
                return next(
                    new Error("Authentication configuration error.")
                );
            }

            const decoded = jwt.verify(
                token.trim(),
                process.env.JWT_SECRET,
                {
                    algorithms: ["HS256"]
                }
            );

            const account = await getAuthenticatedAccount(decoded);

            // Store trusted database identity.
            socket.data.account = account;

            return next();

        } catch (error) {

            console.error(
                "Chat socket authentication failed:",
                error.message
            );

            return next(
                new Error("Authentication failed. Please login again.")
            );
        }
    });

    // =================================
    // CHAT CONNECTION
    // =================================

    chatNamespace.on("connection", async (socket) => {

        const account = socket.data.account;

        console.log(
            "Chat socket connected:",
            socket.id,
            account.role,
            account.id
        );

        // Automatically join the authenticated user's room.
        const userRoom = `user:${account.role}:${account.id}`;

        await socket.join(userRoom);

        socket.emit("chat:connected", {
            success: true,
            account: {
                id: account.id,
                role: account.role,
                name: account.name
            }
        });

        // =================================
        // JOIN CONVERSATION
        // =================================

        socket.on("chat:join_conversation", async (data, callback) => {

            try {

                const conversationId = data?.conversationId;

                if (
                    typeof conversationId !== "string" ||
                    !mongoose.Types.ObjectId.isValid(conversationId)
                ) {
                    return callback?.({
                        success: false,
                        message: "Invalid conversation ID."
                    });
                }

                const conversation = await ChatConversation.findById(
                    conversationId
                );

                if (!conversation) {
                    return callback?.({
                        success: false,
                        message: "Conversation not found."
                    });
                }

                if (
                    !validateConversationAccess(
                        conversation,
                        account
                    )
                ) {
                    return callback?.({
                        success: false,
                        message: "You do not have access to this conversation."
                    });
                }

                const room = `conversation:${conversation._id}`;

                await socket.join(room);

                return callback?.({
                    success: true,
                    message: "Joined chat conversation."
                });

            } catch (error) {

                console.error(
                    "Chat join conversation error:",
                    error
                );

                return callback?.({
                    success: false,
                    message: "Unable to join conversation."
                });
            }
        });

        // =================================
        // LEAVE CONVERSATION
        // =================================

        socket.on("chat:leave_conversation", async (data, callback) => {

            try {

                const conversationId = data?.conversationId;

                if (
                    typeof conversationId !== "string" ||
                    !mongoose.Types.ObjectId.isValid(conversationId)
                ) {
                    return callback?.({
                        success: false,
                        message: "Invalid conversation ID."
                    });
                }

                const conversation = await ChatConversation.findById(
                    conversationId
                );

                if (!conversation) {
                    return callback?.({
                        success: false,
                        message: "Conversation not found."
                    });
                }

                if (
                    !validateConversationAccess(
                        conversation,
                        account
                    )
                ) {
                    return callback?.({
                        success: false,
                        message: "You do not have access to this conversation."
                    });
                }

                await socket.leave(
                    `conversation:${conversation._id}`
                );

                return callback?.({
                    success: true,
                    message: "Left chat conversation."
                });

            } catch (error) {

                console.error(
                    "Chat leave conversation error:",
                    error
                );

                return callback?.({
                    success: false,
                    message: "Unable to leave conversation."
                });
            }
        });

        // =================================
        // DISCONNECT
        // =================================

        socket.on("disconnect", (reason) => {

            console.log(
                "Chat socket disconnected:",
                socket.id,
                reason
            );
        });
    });

    console.log(
        "Authenticated Chat Socket.IO namespace initialized: /chat"
    );

    return chatNamespace;
};

module.exports = {
    initializeChatNamespace
};
