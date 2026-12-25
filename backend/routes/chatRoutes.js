
const express = require("express");
const router = express.Router();

const {
    protect,
    authorizeRoles
} = require("../middleware/authMiddleware");

const {
    getChatContacts,
    getOrCreateConversation,
    getMyConversations,
    getConversationMessages,
    sendMessage,
    markMessagesAsRead,
    getUnreadCount
} = require("../controllers/chatController");

// ALL CHAT ROUTES REQUIRE JWT AUTHENTICATION

router.use(protect);

// ADMIN CHAT CONTACTS
// GET /api/chat/contacts

router.get(
    "/contacts",
    authorizeRoles("admin"),
    getChatContacts
);

// GET OR CREATE CONVERSATION
// POST /api/chat/conversations
// Admin / Customer / Provider

router.post(
    "/conversations",
    authorizeRoles("admin", "customer", "provider"),
    getOrCreateConversation
);

// GET MY CONVERSATIONS
// GET /api/chat/conversations

router.get(
    "/conversations",
    authorizeRoles("admin", "customer", "provider"),
    getMyConversations
);

// GET TOTAL UNREAD COUNT
// GET /api/chat/unread-count

router.get(
    "/unread-count",
    authorizeRoles("admin", "customer", "provider"),
    getUnreadCount
);

// GET CONVERSATION MESSAGE HISTORY
// GET /api/chat/conversations/:id/messages

router.get(
    "/conversations/:id/messages",
    authorizeRoles("admin", "customer", "provider"),
    getConversationMessages
);

// SEND MESSAGE
// POST /api/chat/conversations/:id/messages

router.post(
    "/conversations/:id/messages",
    authorizeRoles("admin", "customer", "provider"),
    sendMessage
);

// MARK MESSAGES AS READ
// PATCH /api/chat/conversations/:id/read

router.patch(
    "/conversations/:id/read",
    authorizeRoles("admin", "customer", "provider"),
    markMessagesAsRead
);

module.exports = router;
