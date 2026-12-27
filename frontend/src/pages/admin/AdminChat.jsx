
import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { io } from "socket.io-client";
import {
    Search,
    Send,
    MessageCircle,
    Users,
    Wrench,
    UserRound,
    ArrowLeft,
    MoreVertical,
    CheckCheck,
    RefreshCw,
    LoaderCircle,
    MessageSquare,
    X
} from "lucide-react";

import DashboardLayout from "../../components/dashboard/DashboardLayout";
import "./AdminChat.css";

const API_URL =
    import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const SOCKET_URL = API_URL.replace(/\/api\/?$/, "");

const getToken = () =>
    localStorage.getItem("nextgarage_token") ||
    sessionStorage.getItem("nextgarage_token");

const getLanguage = () =>
    (localStorage.getItem("nextgarage_language") || "en") === "si"
        ? "si"
        : "en";

const translations = {
    en: {
        title: "Chat Management",
        subtitle: "Communicate with customers and service providers",
        customers: "Customers",
        providers: "Providers",
        conversations: "Conversations",
        contacts: "Contacts",
        search: "Search conversations...",
        searchContacts: "Search customers or providers...",
        noConversations: "No conversations yet",
        noContacts: "No contacts found",
        selectChat: "Select a conversation",
        selectDescription: "Choose a customer or provider to start chatting.",
        startChat: "Start conversation",
        messagePlaceholder: "Type your message...",
        send: "Send",
        online: "Connected",
        admin: "Admin",
        customer: "Customer",
        provider: "Provider",
        loading: "Loading conversations...",
        loadingMessages: "Loading messages...",
        error: "Something went wrong. Please try again.",
        retry: "Retry",
        today: "Today",
        yesterday: "Yesterday",
        closed: "Closed",
        emptyMessage: "No messages yet. Start the conversation!",
        connectionError: "Chat connection unavailable",
        newConversation: "New conversation",
        back: "Back",
        messageRequired: "Please enter a message.",
        failedSend: "Failed to send message.",
        failedCreate: "Unable to start conversation.",
        all: "All",
        unread: "Unread"
    },
    si: {
        title: "පණිවිඩ කළමනාකරණය",
        subtitle: "පාරිභෝගිකයින් සහ සේවා සපයන්නන් සමඟ සම්බන්ධ වන්න",
        customers: "පාරිභෝගිකයින්",
        providers: "සේවා සපයන්නන්",
        conversations: "සංවාද",
        contacts: "සම්බන්ධතා",
        search: "සංවාද සොයන්න...",
        searchContacts: "පාරිභෝගිකයින් හෝ සේවා සපයන්නන් සොයන්න...",
        noConversations: "තවම සංවාද නැත",
        noContacts: "සම්බන්ධතා හමු නොවීය",
        selectChat: "සංවාදයක් තෝරන්න",
        selectDescription: "පණිවිඩ යැවීමට පාරිභෝගිකයෙකු හෝ සේවා සපයන්නෙකු තෝරන්න.",
        startChat: "සංවාදය ආරම්භ කරන්න",
        messagePlaceholder: "ඔබගේ පණිවිඩය ලියන්න...",
        send: "යවන්න",
        online: "සම්බන්ධ වී ඇත",
        admin: "පරිපාලක",
        customer: "පාරිභෝගිකයා",
        provider: "සේවා සපයන්නා",
        loading: "සංවාද ලබාගනිමින්...",
        loadingMessages: "පණිවිඩ ලබාගනිමින්...",
        error: "දෝෂයක් ඇති විය. නැවත උත්සාහ කරන්න.",
        retry: "නැවත උත්සාහ කරන්න",
        today: "අද",
        yesterday: "ඊයේ",
        closed: "වසා ඇත",
        emptyMessage: "තවම පණිවිඩ නැත. සංවාදය ආරම්භ කරන්න!",
        connectionError: "Chat සම්බන්ධතාවය නොමැත",
        newConversation: "නව සංවාදයක්",
        back: "ආපසු",
        messageRequired: "කරුණාකර පණිවිඩයක් ඇතුළත් කරන්න.",
        failedSend: "පණිවිඩය යැවීමට නොහැකි විය.",
        failedCreate: "සංවාදය ආරම්භ කිරීමට නොහැකි විය.",
        all: "සියල්ල",
        unread: "නොකියවූ"
    }
};

/* =========================================
   HELPERS
========================================= */

const getParticipant = (conversation) => {
    if (conversation?.otherParticipant) {
        return conversation.otherParticipant;
    }

    return conversation?.participants?.find(
        (participant) => participant.role !== "admin"
    );
};

const getContactId = (contact) =>
    String(contact?._id || contact?.id || "");

const getContactName = (contact) =>
    contact?.name ||
    contact?.businessName ||
    contact?.username ||
    "Unknown";

const formatTime = (date, language) => {
    if (!date) return "";

    const value = new Date(date);

    if (Number.isNaN(value.getTime())) return "";

    return value.toLocaleTimeString(
        language === "si" ? "si-LK" : "en-US",
        {
            hour: "2-digit",
            minute: "2-digit"
        }
    );
};

const formatDate = (date, language, t) => {
    if (!date) return "";

    const value = new Date(date);

    if (Number.isNaN(value.getTime())) return "";

    const now = new Date();

    const isToday =
        value.toDateString() === now.toDateString();

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    const isYesterday =
        value.toDateString() === yesterday.toDateString();

    if (isToday) return t.today;
    if (isYesterday) return t.yesterday;

    return value.toLocaleDateString(
        language === "si" ? "si-LK" : "en-US",
        {
            day: "2-digit",
            month: "short"
        }
    );
};

/* =========================================
   ADMIN CHAT
========================================= */

function AdminChat() {
    const language = getLanguage();
    const t = translations[language];

    const token = getToken();

    const [contacts, setContacts] = useState({
        customers: [],
        providers: []
    });

    const [conversations, setConversations] = useState([]);
    const [messages, setMessages] = useState([]);

    const [selectedConversation, setSelectedConversation] = useState(null);
    const [selectedContact, setSelectedContact] = useState(null);

    const [activeTab, setActiveTab] = useState("conversations");
    const [contactFilter, setContactFilter] = useState("customers");
    const [conversationFilter, setConversationFilter] = useState("all");

    const [search, setSearch] = useState("");
    const [messageInput, setMessageInput] = useState("");

    const [loading, setLoading] = useState(true);
    const [loadingMessages, setLoadingMessages] = useState(false);
    const [sending, setSending] = useState(false);
    const [creating, setCreating] = useState(false);
    const [error, setError] = useState("");

    const [socketConnected, setSocketConnected] = useState(false);
    const [mobileChatOpen, setMobileChatOpen] = useState(false);

    const socketRef = useRef(null);
    const messagesEndRef = useRef(null);
    const selectedConversationRef = useRef(null);
    const messageInputRef = useRef(null);

    useEffect(() => {
        selectedConversationRef.current =
            selectedConversation?._id || null;
    }, [selectedConversation]);

    /* =====================================
       API HEADERS
    ===================================== */

    const authConfig = useCallback(() => ({
        headers: {
            Authorization: `Bearer ${token}`
        }
    }), [token]);

    /* =====================================
       LOAD CONTACTS
    ===================================== */

    const loadContacts = useCallback(async () => {
        try {
            const response = await axios.get(
                `${API_URL}/chat/contacts`,
                authConfig()
            );

            if (response.data?.success) {
                setContacts({
                    customers: response.data.contacts?.customers || [],
                    providers: response.data.contacts?.providers || []
                });
            }
        } catch (err) {
            console.error(
                "Load chat contacts error:",
                err.response?.data || err.message
            );
            setError(
                err.response?.data?.message || t.error
            );
        }
    }, [authConfig, t.error]);

    /* =====================================
       LOAD CONVERSATIONS
    ===================================== */

    const loadConversations = useCallback(async () => {
        try {
            const response = await axios.get(
                `${API_URL}/chat/conversations`,
                authConfig()
            );

            if (response.data?.success) {
                setConversations(
                    response.data.conversations || []
                );
            }
        } catch (err) {
            console.error(
                "Load conversations error:",
                err.response?.data || err.message
            );

            setError(
                err.response?.data?.message || t.error
            );
        }
    }, [authConfig, t.error]);

    /* =====================================
       INITIAL DATA
    ===================================== */

    const loadInitialData = useCallback(async () => {
        setLoading(true);
        setError("");

        await Promise.all([
            loadContacts(),
            loadConversations()
        ]);

        setLoading(false);
    }, [loadContacts, loadConversations]);

    useEffect(() => {
        if (!token) {
            setLoading(false);
            setError("Authentication token not found.");
            return;
        }

        loadInitialData();
    }, [token, loadInitialData]);

    /* =====================================
       LOAD MESSAGES
    ===================================== */

    const loadMessages = useCallback(async (conversationId) => {
        if (!conversationId) return;

        setLoadingMessages(true);

        try {
            const response = await axios.get(
                `${API_URL}/chat/conversations/${conversationId}/messages`,
                authConfig()
            );

            if (response.data?.success) {
                setMessages(response.data.messages || []);
            }

            await axios.patch(
                `${API_URL}/chat/conversations/${conversationId}/read`,
                {},
                authConfig()
            );

            setConversations((previous) =>
                previous.map((conversation) =>
                    conversation._id === conversationId
                        ? { ...conversation, unreadCount: 0 }
                        : conversation
                )
            );
        } catch (err) {
            console.error(
                "Load messages error:",
                err.response?.data || err.message
            );

            setError(
                err.response?.data?.message || t.error
            );
        } finally {
            setLoadingMessages(false);
        }
    }, [authConfig, t.error]);

    /* =====================================
       SOCKET.IO
    ===================================== */

    useEffect(() => {
        if (!token) return;

        const socket = io(`${SOCKET_URL}/chat`, {
            auth: { token },
            transports: ["websocket", "polling"],
            reconnection: true
        });

        socketRef.current = socket;

        socket.on("connect", () => {
            setSocketConnected(true);

            const conversationId =
                selectedConversationRef.current;

            if (conversationId) {
                socket.emit(
                    "chat:join_conversation",
                    { conversationId }
                );
            }
        });

        socket.on("disconnect", () => {
            setSocketConnected(false);
        });

        socket.on("connect_error", (err) => {
            console.error("Chat socket error:", err.message);
            setSocketConnected(false);
        });

        socket.on("chat:new_message", (payload) => {
            if (!payload?.conversationId || !payload?.message) {
                return;
            }

            const conversationId = payload.conversationId;
            const incomingMessage = payload.message;

            setMessages((previous) => {
                if (
                    selectedConversationRef.current !== conversationId
                ) {
                    return previous;
                }

                if (
                    previous.some(
                        (message) =>
                            message._id === incomingMessage._id
                    )
                ) {
                    return previous;
                }

                return [...previous, incomingMessage];
            });

            setConversations((previous) =>
                previous.map((conversation) =>
                    conversation._id === conversationId
                        ? {
                            ...conversation,
                            lastMessage:
                                incomingMessage.message || "",
                            lastMessageAt:
                                incomingMessage.createdAt || new Date()
                        }
                        : conversation
                )
            );

            if (
                selectedConversationRef.current === conversationId &&
                incomingMessage.sender?.role !== "admin"
            ) {
                axios.patch(
                    `${API_URL}/chat/conversations/${conversationId}/read`,
                    {},
                    authConfig()
                ).catch((err) => {
                    console.error("Mark incoming message read error:", err);
                });
            } else {
                loadConversations();
            }
        });

        socket.on("chat:conversation_updated", () => {
            loadConversations();
        });

        socket.on("chat:messages_read", () => {
            loadConversations();
        });

        socket.on("chat:unread_updated", () => {
            loadConversations();
        });

        return () => {
            socket.removeAllListeners();
            socket.disconnect();
            socketRef.current = null;
            setSocketConnected(false);
        };
    }, [token, authConfig, loadConversations]);

    /* =====================================
       JOIN / LEAVE CONVERSATION
    ===================================== */

    useEffect(() => {
        const socket = socketRef.current;
        const conversationId = selectedConversation?._id;

        if (!socket || !conversationId || !socket.connected) {
            return;
        }

        socket.emit(
            "chat:join_conversation",
            { conversationId },
            (response) => {
                if (response?.success === false) {
                    console.error(
                        "Join conversation failed:",
                        response.message
                    );
                }
            }
        );

        return () => {
            socket.emit(
                "chat:leave_conversation",
                { conversationId }
            );
        };
    }, [selectedConversation?._id, socketConnected]);

    /* =====================================
       AUTO SCROLL
    ===================================== */

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({
            behavior: "smooth"
        });
    }, [messages]);

    /* =====================================
       SELECT CONVERSATION
    ===================================== */

    const openConversation = async (conversation) => {
        if (!conversation?._id) return;

        setSelectedConversation(conversation);
        setSelectedContact(null);
        setMobileChatOpen(true);
        setMessages([]);
        setError("");

        setActiveTab("conversations");

        selectedConversationRef.current = conversation._id;

        if (socketRef.current?.connected) {
            socketRef.current.emit(
                "chat:join_conversation",
                { conversationId: conversation._id }
            );
        }

        await loadMessages(conversation._id);
    };

    /* =====================================
       CREATE / OPEN CONVERSATION
    ===================================== */

    const startConversation = async (contact, role) => {
        const recipientId = getContactId(contact);

        if (!recipientId) {
            setError(t.failedCreate);
            return;
        }

        setCreating(true);
        setError("");

        try {
            const response = await axios.post(
                `${API_URL}/chat/conversations`,
                {
                    recipientRole: role,
                    recipientId
                },
                authConfig()
            );

            if (!response.data?.success || !response.data?.conversation) {
                throw new Error(
                    response.data?.message || t.failedCreate
                );
            }

            const conversation = response.data.conversation;

            setSelectedContact(null);

            await loadConversations();

            setSelectedConversation(conversation);
            selectedConversationRef.current = conversation._id;

            setMobileChatOpen(true);
            setActiveTab("conversations");

            await loadMessages(conversation._id);

        } catch (err) {
            console.error(
                "Create conversation error:",
                err.response?.data || err.message
            );

            setError(
                err.response?.data?.message || t.failedCreate
            );
        } finally {
            setCreating(false);
        }
    };

    /* =====================================
       SEND MESSAGE
    ===================================== */

    const sendMessage = async (event) => {
        event.preventDefault();

        const message = messageInput.trim();
        const conversationId = selectedConversation?._id;

        if (!message || !conversationId || sending) {
            return;
        }

        if (selectedConversation?.isClosed) {
            return;
        }

        setSending(true);
        setError("");

        try {
            const response = await axios.post(
                `${API_URL}/chat/conversations/${conversationId}/messages`,
                { message },
                authConfig()
            );

            if (response.data?.success) {
                const sentMessage = response.data.chatMessage;

                setMessages((previous) => {
                    if (
                        previous.some(
                            (item) => item._id === sentMessage?._id
                        )
                    ) {
                        return previous;
                    }

                    return [...previous, sentMessage];
                });

                setMessageInput("");

                await loadConversations();
            }

        } catch (err) {
            console.error(
                "Send message error:",
                err.response?.data || err.message
            );

            setError(
                err.response?.data?.message || t.failedSend
            );
        } finally {
            setSending(false);
            messageInputRef.current?.focus();
        }
    };

    /* =====================================
       FILTER CONVERSATIONS
    ===================================== */

    const filteredConversations = conversations.filter((conversation) => {
        const participant = getParticipant(conversation);

        const matchesSearch =
            !search ||
            getContactName(participant)
                .toLowerCase()
                .includes(search.toLowerCase()) ||
            (conversation.lastMessage || "")
                .toLowerCase()
                .includes(search.toLowerCase());

        const matchesRole =
            conversationFilter === "all" ||
            participant?.role === conversationFilter;

        const matchesUnread =
            conversationFilter !== "unread" ||
            Number(conversation.unreadCount || 0) > 0;

        return matchesSearch && matchesRole && matchesUnread;
    });

    /* =====================================
       FILTER CONTACTS
    ===================================== */

    const availableContacts =
        contacts[contactFilter] || [];

    const filteredContacts = availableContacts.filter((contact) => {
        const value = search.toLowerCase();

        return (
            getContactName(contact).toLowerCase().includes(value) ||
            (contact.phone || "").toLowerCase().includes(value) ||
            (contact.email || "").toLowerCase().includes(value) ||
            (contact.businessName || "").toLowerCase().includes(value)
        );
    });

    const selectedParticipant =
        getParticipant(selectedConversation);

    const totalUnread = conversations.reduce(
        (total, conversation) =>
            total + Number(conversation.unreadCount || 0),
        0
    );

    /* =====================================
       MESSAGE BUBBLE
    ===================================== */

    const renderMessage = (item) => {
        const isAdmin = item.sender?.role === "admin";

        return (
            <div
                key={item._id}
                className={`admin-chat-message-row ${
                    isAdmin ? "sent" : "received"
                }`}
            >
                <div
                    className={`admin-chat-message-bubble ${
                        isAdmin ? "sent" : "received"
                    }`}
                >
                    <p>{item.message}</p>

                    <div className="admin-chat-message-meta">
                        <span>
                            {formatTime(item.createdAt, language)}
                        </span>

                        {isAdmin && (
                            <CheckCheck
                                size={14}
                                className={
                                    item.isRead
                                        ? "message-read"
                                        : "message-unread"
                                }
                            />
                        )}
                    </div>
                </div>
            </div>
        );
    };

    /* =====================================
       PAGE UI
    ===================================== */

    return (
        <DashboardLayout
            role="admin"
            pageTitle={t.title}
        >
            <div className="admin-chat-page">

                {/* PAGE HEADER */}

                <div className="admin-chat-header">
                    <div>
                        <h2>{t.title}</h2>
                        <p>{t.subtitle}</p>
                    </div>

                    <div className="admin-chat-header-status">
                        <span
                            className={`admin-chat-status-dot ${
                                socketConnected ? "connected" : ""
                            }`}
                        />
                        <span>
                            {socketConnected
                                ? t.online
                                : t.connectionError}
                        </span>
                    </div>
                </div>

                {error && (
                    <div className="admin-chat-error">
                        <span>{error}</span>
                        <button
                            type="button"
                            onClick={() => setError("")}
                            aria-label="Close error"
                        >
                            <X size={17} />
                        </button>
                    </div>
                )}

                {/* MAIN CHAT CONTAINER */}

                <div
                    className={`admin-chat-container ${
                        mobileChatOpen ? "mobile-chat-active" : ""
                    }`}
                >

                    {/* LEFT PANEL */}

                    <aside className="admin-chat-sidebar">

                        <div className="admin-chat-sidebar-heading">
                            <div>
                                <h3>{t.conversations}</h3>
                                <span>
                                    {conversations.length}{" "}
                                    {language === "si"
                                        ? "සංවාද"
                                        : "conversations"}
                                </span>
                            </div>

                            {totalUnread > 0 && (
                                <span className="admin-chat-total-unread">
                                    {totalUnread > 99 ? "99+" : totalUnread}
                                </span>
                            )}
                        </div>

                        {/* TABS */}

                        <div className="admin-chat-main-tabs">
                            <button
                                type="button"
                                className={
                                    activeTab === "conversations"
                                        ? "active"
                                        : ""
                                }
                                onClick={() => {
                                    setActiveTab("conversations");
                                    setSearch("");
                                }}
                            >
                                <MessageCircle size={17} />
                                {t.conversations}
                            </button>

                            <button
                                type="button"
                                className={
                                    activeTab === "contacts"
                                        ? "active"
                                        : ""
                                }
                                onClick={() => {
                                    setActiveTab("contacts");
                                    setSearch("");
                                }}
                            >
                                <Users size={17} />
                                {t.contacts}
                            </button>
                        </div>

                        {/* SEARCH */}

                        <div className="admin-chat-search">
                            <Search size={18} />

                            <input
                                type="text"
                                placeholder={
                                    activeTab === "contacts"
                                        ? t.searchContacts
                                        : t.search
                                }
                                value={search}
                                onChange={(event) =>
                                    setSearch(event.target.value)
                                }
                            />

                            {search && (
                                <button
                                    type="button"
                                    onClick={() => setSearch("")}
                                >
                                    <X size={15} />
                                </button>
                            )}
                        </div>

                        {/* CONVERSATION FILTER */}

                        {activeTab === "conversations" && (
                            <div className="admin-chat-filters">
                                <button
                                    type="button"
                                    className={
                                        conversationFilter === "all"
                                            ? "active"
                                            : ""
                                    }
                                    onClick={() =>
                                        setConversationFilter("all")
                                    }
                                >
                                    {t.all}
                                </button>

                                <button
                                    type="button"
                                    className={
                                        conversationFilter === "customer"
                                            ? "active"
                                            : ""
                                    }
                                    onClick={() =>
                                        setConversationFilter("customer")
                                    }
                                >
                                    {t.customers}
                                </button>

                                <button
                                    type="button"
                                    className={
                                        conversationFilter === "provider"
                                            ? "active"
                                            : ""
                                    }
                                    onClick={() =>
                                        setConversationFilter("provider")
                                    }
                                >
                                    {t.providers}
                                </button>

                                <button
                                    type="button"
                                    className={
                                        conversationFilter === "unread"
                                            ? "active"
                                            : ""
                                    }
                                    onClick={() =>
                                        setConversationFilter("unread")
                                    }
                                >
                                    {t.unread}
                                </button>
                            </div>
                        )}

                        {/* CONTACT FILTER */}

                        {activeTab === "contacts" && (
                            <div className="admin-chat-contact-tabs">
                                <button
                                    type="button"
                                    className={
                                        contactFilter === "customers"
                                            ? "active"
                                            : ""
                                    }
                                    onClick={() =>
                                        setContactFilter("customers")
                                    }
                                >
                                    <Users size={15} />
                                    {t.customers}
                                </button>

                                <button
                                    type="button"
                                    className={
                                        contactFilter === "providers"
                                            ? "active"
                                            : ""
                                    }
                                    onClick={() =>
                                        setContactFilter("providers")
                                    }
                                >
                                    <Wrench size={15} />
                                    {t.providers}
                                </button>
                            </div>
                        )}

                        {/* LIST */}

                        <div className="admin-chat-list">

                            {loading ? (
                                <div className="admin-chat-loading">
                                    <LoaderCircle className="spin" size={27} />
                                    <span>{t.loading}</span>
                                </div>
                            ) : activeTab === "conversations" ? (

                                filteredConversations.length > 0 ? (
                                    filteredConversations.map((conversation) => {
                                        const participant =
                                            getParticipant(conversation);

                                        const unread =
                                            Number(conversation.unreadCount || 0);

                                        const isSelected =
                                            selectedConversation?._id ===
                                            conversation._id;

                                        return (
                                            <button
                                                type="button"
                                                key={conversation._id}
                                                className={`admin-chat-list-item ${
                                                    isSelected ? "active" : ""
                                                }`}
                                                onClick={() =>
                                                    openConversation(conversation)
                                                }
                                            >
                                                <div className="admin-chat-avatar">
                                                    {participant?.role === "provider" ? (
                                                        <Wrench size={20} />
                                                    ) : (
                                                        <UserRound size={20} />
                                                    )}
                                                </div>

                                                <div className="admin-chat-list-info">
                                                    <div className="admin-chat-list-top">
                                                        <strong>
                                                            {getContactName(participant)}
                                                        </strong>

                                                        <span>
                                                            {formatDate(
                                                                conversation.lastMessageAt,
                                                                language,
                                                                t
                                                            )}
                                                        </span>
                                                    </div>

                                                    <div className="admin-chat-list-bottom">
                                                        <span className="admin-chat-last-message">
                                                            {conversation.lastMessage ||
                                                                t.emptyMessage}
                                                        </span>

                                                        {unread > 0 && (
                                                            <span className="admin-chat-unread-count">
                                                                {unread > 99
                                                                    ? "99+"
                                                                    : unread}
                                                            </span>
                                                        )}
                                                    </div>

                                                    <small>
                                                        {participant?.role === "provider"
                                                            ? t.provider
                                                            : t.customer}
                                                    </small>
                                                </div>
                                            </button>
                                        );
                                    })
                                ) : (
                                    <div className="admin-chat-empty-list">
                                        <MessageSquare size={32} />
                                        <p>{t.noConversations}</p>
                                    </div>
                                )

                            ) : (

                                filteredContacts.length > 0 ? (
                                    filteredContacts.map((contact) => {
                                        const role =
                                            contactFilter === "customers"
                                                ? "customer"
                                                : "provider";

                                        const contactId =
                                            getContactId(contact);

                                        return (
                                            <div
                                                className="admin-chat-contact-item"
                                                key={contactId}
                                            >
                                                <div className="admin-chat-avatar">
                                                    {role === "provider" ? (
                                                        <Wrench size={20} />
                                                    ) : (
                                                        <UserRound size={20} />
                                                    )}
                                                </div>

                                                <div className="admin-chat-contact-info">
                                                    <strong>
                                                        {getContactName(contact)}
                                                    </strong>

                                                    <span>
                                                        {contact.businessName ||
                                                            contact.phone ||
                                                            contact.email ||
                                                            (role === "provider"
                                                                ? t.provider
                                                                : t.customer)}
                                                    </span>
                                                </div>

                                                <button
                                                    type="button"
                                                    className="admin-chat-start-button"
                                                    title={t.startChat}
                                                    disabled={creating}
                                                    onClick={() =>
                                                        startConversation(
                                                            contact,
                                                            role
                                                        )
                                                    }
                                                >
                                                    {creating ? (
                                                        <LoaderCircle
                                                            size={17}
                                                            className="spin"
                                                        />
                                                    ) : (
                                                        <MessageCircle size={17} />
                                                    )}
                                                </button>
                                            </div>
                                        );
                                    })
                                ) : (
                                    <div className="admin-chat-empty-list">
                                        <Users size={32} />
                                        <p>{t.noContacts}</p>
                                    </div>
                                )
                            )}
                        </div>

                        <button
                            type="button"
                            className="admin-chat-refresh"
                            onClick={loadInitialData}
                            disabled={loading}
                        >
                            <RefreshCw
                                size={15}
                                className={loading ? "spin" : ""}
                            />
                            {t.retry}
                        </button>
                    </aside>

                    {/* RIGHT CHAT PANEL */}

                    <section className="admin-chat-main">

                        {selectedConversation ? (
                            <>
                                {/* CHAT HEADER */}

                                <div className="admin-chat-conversation-header">

                                    <button
                                        type="button"
                                        className="admin-chat-mobile-back"
                                        onClick={() =>
                                            setMobileChatOpen(false)
                                        }
                                    >
                                        <ArrowLeft size={20} />
                                    </button>

                                    <div className="admin-chat-avatar header-avatar">
                                        {selectedParticipant?.role === "provider" ? (
                                            <Wrench size={21} />
                                        ) : (
                                            <UserRound size={21} />
                                        )}
                                    </div>

                                    <div className="admin-chat-conversation-user">
                                        <strong>
                                            {getContactName(selectedParticipant)}
                                        </strong>

                                        <span>
                                            {selectedParticipant?.role === "provider"
                                                ? t.provider
                                                : t.customer}
                                        </span>
                                    </div>

                                    <div className="admin-chat-header-actions">
                                        {selectedConversation.isClosed && (
                                            <span className="admin-chat-closed">
                                                {t.closed}
                                            </span>
                                        )}

                                        <button
                                            type="button"
                                            title={t.retry}
                                            onClick={() =>
                                                loadMessages(
                                                    selectedConversation._id
                                                )
                                            }
                                        >
                                            <RefreshCw size={18} />
                                        </button>
                                    </div>
                                </div>

                                {/* MESSAGES */}

                                <div className="admin-chat-messages">

                                    {loadingMessages ? (
                                        <div className="admin-chat-loading">
                                            <LoaderCircle
                                                size={28}
                                                className="spin"
                                            />
                                            <span>{t.loadingMessages}</span>
                                        </div>
                                    ) : messages.length > 0 ? (
                                        <>
                                            {messages.map(renderMessage)}
                                            <div ref={messagesEndRef} />
                                        </>
                                    ) : (
                                        <div className="admin-chat-empty-messages">
                                            <div>
                                                <MessageCircle size={35} />
                                            </div>
                                            <p>{t.emptyMessage}</p>
                                        </div>
                                    )}

                                </div>

                                {/* MESSAGE INPUT */}

                                <form
                                    className="admin-chat-input-area"
                                    onSubmit={sendMessage}
                                >
                                    <input
                                        ref={messageInputRef}
                                        type="text"
                                        placeholder={t.messagePlaceholder}
                                        value={messageInput}
                                        onChange={(event) =>
                                            setMessageInput(event.target.value)
                                        }
                                        maxLength={5000}
                                        disabled={
                                            sending ||
                                            selectedConversation.isClosed
                                        }
                                    />

                                    <button
                                        type="submit"
                                        disabled={
                                            !messageInput.trim() ||
                                            sending ||
                                            selectedConversation.isClosed
                                        }
                                    >
                                        {sending ? (
                                            <LoaderCircle
                                                size={19}
                                                className="spin"
                                            />
                                        ) : (
                                            <Send size={19} />
                                        )}
                                    </button>
                                </form>
                            </>
                        ) : (
                            <div className="admin-chat-welcome">
                                <div className="admin-chat-welcome-icon">
                                    <MessageCircle size={43} />
                                </div>

                                <h2>{t.selectChat}</h2>

                                <p>{t.selectDescription}</p>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setActiveTab("contacts");
                                        setSearch("");
                                    }}
                                >
                                    <MessageCircle size={18} />
                                    {t.newConversation}
                                </button>
                            </div>
                        )}

                    </section>
                </div>
            </div>
        </DashboardLayout>
    );
}

export default AdminChat;
