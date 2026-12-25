
const mongoose = require("mongoose");

const User = require("../models/User");
const Provider = require("../models/Provider");
const ChatConversation = require("../models/ChatConversation");
const ChatMessage = require("../models/ChatMessage");

// COMMON HELPERS

const createError = (message, status = 500) => {
    const error = new Error(message);
    error.status = status;
    return error;
};

const handleError = (res, error, label) => {
    console.error(`${label}:`, error);

    let status = error.status || 500;

    if (error instanceof mongoose.Error.ValidationError) {
        status = 400;
    } else if (error instanceof mongoose.Error.CastError) {
        status = 400;
    } else if (error.code === 11000) {
        status = 409;
    }

    return res.status(status).json({
        success: false,
        message:
            status === 500
                ? "Something went wrong. Please try again."
                : error.message
    });
};

// AUTHENTICATED ACCOUNT

const getAuthenticatedAccount = async (req) => {
    const { id, role } = req.user || {};

    if (!id || !role) {
        throw createError("Unauthorized account.", 401);
    }

    // ADMIN
    if (role === "admin") {

        if (!mongoose.Types.ObjectId.isValid(id)) {
            throw createError("Invalid admin ID.", 400);
        }

        const admin = await User.findOne({
            _id: id,
            role: "admin",
            isBlocked: false
        }).select("_id name username");

        if (!admin) {
            throw createError("Admin account not found or blocked.", 404);
        }

        return {
            id: admin._id.toString(),
            role: "admin",
            name: admin.name || admin.username || "Admin"
        };
    }

    // CUSTOMER
    if (role === "customer") {

        const customer = await User.findOne({
            phone: id,
            role: "customer",
            isBlocked: false
        }).select("_id name phone");

        if (!customer) {
            throw createError("Customer account not found or blocked.", 404);
        }

        return {
            id: customer.phone,
            role: "customer",
            name: customer.name || "Customer"
        };
    }

    // PROVIDER
    if (role === "provider") {

        if (!mongoose.Types.ObjectId.isValid(id)) {
            throw createError("Invalid provider ID.", 400);
        }

        const provider = await Provider.findOne({
            _id: id,
            isBlocked: false
        }).select("_id name businessName phone");

        if (!provider) {
            throw createError("Provider account not found or blocked.", 404);
        }

        return {
            id: provider._id.toString(),
            role: "provider",
            name: provider.businessName || provider.name || "Provider"
        };
    }

    throw createError("Invalid account role.", 403);
};

// CONVERSATION HELPERS

const getConversationType = (role) => {

    if (role === "customer") {
        return "customer_admin";
    }

    if (role === "provider") {
        return "provider_admin";
    }

    return null;
};

// Create a deterministic key for one admin + one recipient.
// This prevents duplicate conversations for the same pair.

const createParticipantKey = (adminId, recipientRole, recipientId) => {

    return [
        "admin",
        String(adminId),
        recipientRole,
        String(recipientId)
    ].join(":");
};

const getOtherParticipant = (conversation, account) => {

    return conversation.participants.find(
        participant =>
            !(
                participant.role === account.role &&
                String(participant.id) === String(account.id)
            )
    );
};

const isParticipant = (conversation, account) => {

    return conversation.participants.some(
        participant =>
            participant.role === account.role &&
            String(participant.id) === String(account.id)
    );
};

const validateConversationAccess = (conversation, account) => {

    if (
        !conversation ||
        !Array.isArray(conversation.participants) ||
        conversation.participants.length !== 2 ||
        !isParticipant(conversation, account)
    ) {
        return false;
    }

    const admin = conversation.participants.find(
        participant => participant.role === "admin"
    );

    const other = conversation.participants.find(
        participant =>
            participant.role === "customer" ||
            participant.role === "provider"
    );

    if (!admin || !other) {
        return false;
    }

    if (
        other.role === "customer" &&
        conversation.conversationType !== "customer_admin"
    ) {
        return false;
    }

    if (
        other.role === "provider" &&
        conversation.conversationType !== "provider_admin"
    ) {
        return false;
    }

    return true;
};

// FIND EXISTING CONVERSATION

const findConversation = async (
    adminId,
    recipientRole,
    recipientId
) => {

    const participantKey = createParticipantKey(
        adminId,
        recipientRole,
        recipientId
    );

    return ChatConversation.findOne({
        participantKey
    });
};

// SOCKET EMITTER

const getChatNamespace = (req) => {

    const io = req.app.get("io");

    if (!io) {
        return null;
    }

    return io.of("/chat");
};

// GET AVAILABLE CHAT CONTACTS
// ADMIN ONLY
// GET /api/chat/contacts

const getChatContacts = async (req, res) => {

    try {

        const account = await getAuthenticatedAccount(req);

        if (account.role !== "admin") {
            throw createError(
                "Only admins can access chat contacts.",
                403
            );
        }

        const [customers, providers] = await Promise.all([

            User.find({
                role: "customer",
                isBlocked: false
            })
                .select("name phone email")
                .sort({ name: 1 })
                .lean(),

            Provider.find({
                isBlocked: false
            })
                .select("name phone email businessName")
                .sort({ name: 1 })
                .lean()

        ]);

        return res.status(200).json({

            success: true,

            contacts: {

                customers: customers.map(customer => ({
                    id: customer.phone,
                    name: customer.name || "Customer",
                    phone: customer.phone,
                    email: customer.email || ""
                })),

                providers: providers.map(provider => ({
                    id: provider._id.toString(),
                    name: provider.businessName || provider.name || "Provider",
                    phone: provider.phone,
                    email: provider.email || ""
                }))

            }

        });

    } catch (error) {

        return handleError(
            res,
            error,
            "Get chat contacts error"
        );
    }
};

// GET OR CREATE CONVERSATION
// POST /api/chat/conversations

const getOrCreateConversation = async (req, res) => {

    try {

        const account = await getAuthenticatedAccount(req);

        const { recipientId, recipientRole } = req.body || {};

        let admin;
        let recipient;

        // ADMIN INITIATES CHAT

        if (account.role === "admin") {

            if (!["customer", "provider"].includes(recipientRole)) {
                throw createError("Invalid recipient role.", 400);
            }

            if (
                typeof recipientId !== "string" ||
                !recipientId.trim()
            ) {
                throw createError("Recipient ID is required.", 400);
            }

            admin = account;

            // CUSTOMER
            if (recipientRole === "customer") {

                const customer = await User.findOne({
                    phone: recipientId.trim(),
                    role: "customer",
                    isBlocked: false
                }).select("name phone");

                if (!customer) {
                    throw createError("Customer not found.", 404);
                }

                recipient = {
                    id: customer.phone,
                    role: "customer",
                    name: customer.name || "Customer"
                };
            }

            // PROVIDER
            if (recipientRole === "provider") {

                if (!mongoose.Types.ObjectId.isValid(recipientId)) {
                    throw createError("Invalid provider ID.", 400);
                }

                const provider = await Provider.findOne({
                    _id: recipientId,
                    isBlocked: false
                }).select("name businessName");

                if (!provider) {
                    throw createError("Provider not found.", 404);
                }

                recipient = {
                    id: provider._id.toString(),
                    role: "provider",
                    name: provider.businessName || provider.name || "Provider"
                };
            }

        } else {

            // CUSTOMER / PROVIDER INITIATES

            if (recipientId || recipientRole) {
                throw createError(
                    "Customers and providers cannot select chat recipients.",
                    403
                );
            }

            recipient = account;

            // Find the platform admin.
            const firstAdmin = await User.findOne({
                role: "admin",
                isBlocked: false
            })
                .sort({ createdAt: 1, _id: 1 })
                .select("_id name username");

            if (!firstAdmin) {
                throw createError(
                    "Admin support is currently unavailable.",
                    503
                );
            }

            admin = {
                id: firstAdmin._id.toString(),
                role: "admin",
                name: firstAdmin.name || firstAdmin.username || "Admin"
            };
        }

        // CONVERSATION IDENTITY

        const conversationType = getConversationType(
            recipient.role
        );

        const participantKey = createParticipantKey(
            admin.id,
            recipient.role,
            recipient.id
        );

        // FIND EXISTING CONVERSATION

        const existing = await ChatConversation.findOne({
            participantKey
        });

        if (existing) {

            return res.status(200).json({
                success: true,
                message: "Existing conversation found.",
                conversation: existing
            });
        }

        // CREATE NEW CONVERSATION

        const participants = [
            {
                role: "admin",
                id: admin.id,
                name: admin.name
            },
            {
                role: recipient.role,
                id: recipient.id,
                name: recipient.name
            }
        ];

        try {

            const conversation = await ChatConversation.create({

                participants,

                conversationType,

                participantKey,

                lastMessage: "",

                lastMessageAt: new Date(),

                unreadCounts: {
                    admin: 0,
                    customer: 0,
                    provider: 0
                }

            });

            return res.status(201).json({
                success: true,
                message: "Conversation created successfully.",
                conversation
            });

        } catch (creationError) {

            // Another request may have created the same
            // conversation at the same time.

            if (creationError.code === 11000) {

                const existingConversation =
                    await ChatConversation.findOne({
                        participantKey
                    });

                if (existingConversation) {

                    return res.status(200).json({
                        success: true,
                        message: "Existing conversation found.",
                        conversation: existingConversation
                    });
                }
            }

            throw creationError;
        }

    } catch (error) {

        return handleError(
            res,
            error,
            "Create conversation error"
        );
    }
};

// GET MY CONVERSATIONS
// GET /api/chat/conversations

const getMyConversations = async (req, res) => {

    try {

        const account = await getAuthenticatedAccount(req);

        const conversations = await ChatConversation.find({

            participants: {
                $elemMatch: {
                    role: account.role,
                    id: account.id
                }
            }

        })
            .sort({ lastMessageAt: -1 })
            .lean();

        const formatted = conversations.map(conversation => {

            const other = getOtherParticipant(
                conversation,
                account
            );

            return {
                ...conversation,

                otherParticipant: other || null,

                unreadCount:
                    conversation.unreadCounts?.[account.role] || 0
            };
        });

        return res.status(200).json({

            success: true,

            total: formatted.length,

            conversations: formatted

        });

    } catch (error) {

        return handleError(
            res,
            error,
            "Get conversations error"
        );
    }
};

// GET CONVERSATION MESSAGES
// GET /api/chat/conversations/:id/messages

const getConversationMessages = async (req, res) => {

    try {

        const account = await getAuthenticatedAccount(req);

        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            throw createError("Invalid conversation ID.", 400);
        }

        const conversation = await ChatConversation.findById(id);

        if (!validateConversationAccess(conversation, account)) {
            throw createError("Conversation not found.", 404);
        }

        const limit = Math.min(
            Math.max(parseInt(req.query.limit, 10) || 50, 1),
            100
        );

        const messages = await ChatMessage.find({

            conversation: id,

            isDeleted: false

        })
            .sort({ createdAt: -1, _id: -1 })
            .limit(limit)
            .lean();

        return res.status(200).json({

            success: true,

            messages: messages.reverse(),

            total: messages.length

        });

    } catch (error) {

        return handleError(
            res,
            error,
            "Get chat messages error"
        );
    }
};

// SEND MESSAGE
// POST /api/chat/conversations/:id/messages

const sendMessage = async (req, res) => {

    try {

        const account = await getAuthenticatedAccount(req);

        const { id } = req.params;

        const { message } = req.body || {};

        if (!mongoose.Types.ObjectId.isValid(id)) {
            throw createError("Invalid conversation ID.", 400);
        }

        if (
            typeof message !== "string" ||
            !message.trim() ||
            message.trim().length > 5000
        ) {
            throw createError(
                "Message must contain 1 to 5000 characters.",
                400
            );
        }

        const conversation = await ChatConversation.findById(id);

        if (!validateConversationAccess(conversation, account)) {
            throw createError("Conversation not found.", 404);
        }

        if (conversation.isClosed) {
            throw createError("This conversation is closed.", 403);
        }

        const receiver = getOtherParticipant(
            conversation,
            account
        );

        if (!receiver) {
            throw createError(
                "Invalid conversation participants.",
                403
            );
        }

        // Customer <-> Provider is never permitted.
        if (
            receiver.role === account.role ||
            !["admin", "customer", "provider"].includes(receiver.role) ||
            receiver.role === "platform"
        ) {
            throw createError(
                "This chat is not permitted.",
                403
            );
        }

        // SAVE MESSAGE

        const chatMessage = await ChatMessage.create({

            conversation: conversation._id,

            sender: {
                role: account.role,
                id: account.id,
                name: account.name
            },

            receiver: {
                role: receiver.role,
                id: receiver.id
            },

            messageType: "text",

            message: message.trim()

        });

        // UPDATE CONVERSATION ATOMICALLY

        const updatedConversation =
            await ChatConversation.findByIdAndUpdate(

                conversation._id,

                {
                    $set: {
                        lastMessage: message.trim(),
                        lastMessageAt: chatMessage.createdAt
                    },

                    $inc: {
                        [`unreadCounts.${receiver.role}`]: 1
                    }
                },

                {
                    new: true,
                    runValidators: true
                }
            );

        if (!updatedConversation) {
            throw createError(
                "Unable to update conversation.",
                500
            );
        }

        // REAL-TIME SOCKET DELIVERY

        const chatNamespace = getChatNamespace(req);

        if (chatNamespace) {

            // Send to users currently inside conversation room.
            chatNamespace
                .to(`conversation:${conversation._id}`)
                .emit("chat:new_message", {

                    conversationId: conversation._id.toString(),

                    message: chatMessage

                });

            // Notify receiver even when conversation is not open.
            chatNamespace
                .to(`user:${receiver.role}:${receiver.id}`)
                .emit("chat:conversation_updated", {

                    conversationId: conversation._id.toString(),

                    lastMessage: message.trim(),

                    lastMessageAt: updatedConversation.lastMessageAt,

                    unreadCount:
                        updatedConversation.unreadCounts[receiver.role]

                });
        }

        return res.status(201).json({

            success: true,

            message: "Message sent successfully.",

            chatMessage,

            conversation: updatedConversation

        });

    } catch (error) {

        return handleError(
            res,
            error,
            "Send chat message error"
        );
    }
};

// MARK MESSAGES AS READ
// PATCH /api/chat/conversations/:id/read

const markMessagesAsRead = async (req, res) => {

    try {

        const account = await getAuthenticatedAccount(req);

        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            throw createError("Invalid conversation ID.", 400);
        }

        const conversation = await ChatConversation.findById(id);

        if (!validateConversationAccess(conversation, account)) {
            throw createError("Conversation not found.", 404);
        }

        const now = new Date();

        const result = await ChatMessage.updateMany(

            {
                conversation: id,

                "receiver.role": account.role,

                "receiver.id": account.id,

                isRead: false
            },

            {
                $set: {
                    isRead: true,
                    readAt: now
                }
            }
        );

        // Reset only this authenticated user's unread count.
        const updatedConversation =
            await ChatConversation.findByIdAndUpdate(

                id,

                {
                    $set: {
                        [`unreadCounts.${account.role}`]: 0
                    }
                },

                {
                    new: true
                }
            );

        // REAL-TIME READ NOTIFICATION

        const chatNamespace = getChatNamespace(req);

        if (chatNamespace) {

            chatNamespace
                .to(`conversation:${conversation._id}`)
                .emit("chat:messages_read", {

                    conversationId: conversation._id.toString(),

                    readerRole: account.role,

                    readerId: account.id,

                    readAt: now

                });

            // Update unread badge for the reader's other tabs.
            chatNamespace
                .to(`user:${account.role}:${account.id}`)
                .emit("chat:unread_updated", {

                    conversationId: conversation._id.toString(),

                    unreadCount: 0

                });
        }

        return res.status(200).json({

            success: true,

            message: "Messages marked as read.",

            modifiedCount: result.modifiedCount,

            unreadCount:
                updatedConversation?.unreadCounts?.[account.role] || 0

        });

    } catch (error) {

        return handleError(
            res,
            error,
            "Mark messages read error"
        );
    }
};
// GET TOTAL UNREAD COUNT
// GET /api/chat/unread-count

const getUnreadCount = async (req, res) => {

    try {

        const account = await getAuthenticatedAccount(req);

        const result = await ChatConversation.aggregate([

            {
                $match: {
                    participants: {
                        $elemMatch: {
                            role: account.role,
                            id: account.id
                        }
                    }
                }
            },

            {
                $group: {
                    _id: null,

                    total: {
                        $sum: `$unreadCounts.${account.role}`
                    }
                }
            }

        ]);

        return res.status(200).json({

            success: true,

            unreadCount: result[0]?.total || 0

        });

    } catch (error) {

        return handleError(
            res,
            error,
            "Get unread count error"
        );
    }
};

// EXPORT CONTROLLERS
module.exports = {

    getChatContacts,

    getOrCreateConversation,

    getMyConversations,

    getConversationMessages,

    sendMessage,

    markMessagesAsRead,

    getUnreadCount

};
