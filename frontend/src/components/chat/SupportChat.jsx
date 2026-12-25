
import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { io } from "socket.io-client";
import {
    MessageCircle,
    Send,
    RefreshCw,
    ArrowLeft,
    ShieldCheck,
    CheckCheck,
    AlertCircle,
    ImagePlus,
    RotateCcw,
    X
} from "lucide-react";

import DashboardLayout from "../dashboard/DashboardLayout";
import "./SupportChat.css";

const API_URL =
    import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const SOCKET_URL = API_URL.replace(/\/api\/?$/, "");

const MAX_WALLPAPER_SIZE = 1.5 * 1024 * 1024;

function getToken() {
    return (
        localStorage.getItem("nextgarage_token") ||
        sessionStorage.getItem("nextgarage_token")
    );
}

function getLanguage() {
    return localStorage.getItem("nextgarage_language") === "si"
        ? "si"
        : "en";
}

function getConversationId(conversation) {
    const id = conversation?._id || conversation?.id;

    if (id && typeof id === "object") {
        return String(id._id || id.id || "");
    }

    return id ? String(id) : "";
}

function getIncomingConversationId(message) {
    return getConversationId({
        _id:
            message?.conversation?._id ||
            message?.conversation ||
            message?.conversationId?._id ||
            message?.conversationId
    });
}

function SupportChat({ role = "customer" }) {
    const language = getLanguage();
    const isSinhala = language === "si";

    const wallpaperKey = `nextgarage_chat_wallpaper_${role}`;

    const [conversations, setConversations] = useState([]);
    const [selectedConversation, setSelectedConversation] = useState(null);
    const [messages, setMessages] = useState([]);
    const [message, setMessage] = useState("");

    const [loading, setLoading] = useState(true);
    const [messagesLoading, setMessagesLoading] = useState(false);
    const [sending, setSending] = useState(false);
    const [starting, setStarting] = useState(false);

    const [error, setError] = useState("");
    const [socketConnected, setSocketConnected] = useState(false);
    const [mobileChatOpen, setMobileChatOpen] = useState(false);

    const [wallpaper, setWallpaper] = useState(() => {
        try {
            return localStorage.getItem(wallpaperKey) || "";
        } catch {
            return "";
        }
    });

    const socketRef = useRef(null);
    const messagesEndRef = useRef(null);
    const selectedRef = useRef(null);
    const wallpaperInputRef = useRef(null);

    const t = {
        title: isSinhala ? "පරිපාලක සමඟ පණිවිඩ" : "Chat with Admin",
        subtitle: isSinhala
            ? "Next Garage LK සහාය කණ්ඩායම සමඟ සම්බන්ධ වන්න."
            : "Contact the Next Garage LK support team.",

        conversations: isSinhala ? "සංවාද" : "Conversations",
        admin: isSinhala ? "පරිපාලක" : "Administrator",
        support: isSinhala ? "සහාය කණ්ඩායම" : "Support Team",

        online: isSinhala ? "සම්බන්ධයි" : "Connected",
        offline: isSinhala ? "සම්බන්ධ වී නැත" : "Disconnected",

        placeholder: isSinhala
            ? "ඔබගේ පණිවිඩය මෙහි ලියන්න..."
            : "Type your message...",

        send: isSinhala ? "යවන්න" : "Send",

        start: isSinhala
            ? "සංවාදය ආරම්භ කරන්න"
            : "Start Conversation",

        noConversation: isSinhala
            ? "තවම සංවාදයක් නැත"
            : "No conversations yet",

        noConversationText: isSinhala
            ? "පරිපාලක සහාය කණ්ඩායම සමඟ කතා කිරීම ආරම්භ කරන්න."
            : "Start a conversation with the admin support team.",

        choose: isSinhala
            ? "සංවාදයක් තෝරන්න"
            : "Select a conversation",

        chooseText: isSinhala
            ? "ඔබගේ පණිවිඩ මෙහි පෙන්වනු ඇත."
            : "Your messages will appear here.",

        loading: isSinhala ? "පූරණය වෙමින්..." : "Loading...",

        failed: isSinhala
            ? "Chat තොරතුරු ලබා ගැනීමට නොහැකි විය."
            : "Unable to load chat information.",

        sendFailed: isSinhala
            ? "පණිවිඩය යැවීමට නොහැකි විය."
            : "Failed to send message.",

        startFailed: isSinhala
            ? "සංවාදය ආරම්භ කිරීමට නොහැකි විය."
            : "Could not start the conversation.",

        refresh: isSinhala ? "නැවත පූරණය" : "Refresh",
        back: isSinhala ? "ආපසු" : "Back",

        changeWallpaper: isSinhala
            ? "Wallpaper වෙනස් කරන්න"
            : "Change Wallpaper",

        defaultWallpaper: isSinhala
            ? "Default Wallpaper"
            : "Default Wallpaper",

        wallpaperSuccess: isSinhala
            ? "Wallpaper සාර්ථකව වෙනස් කරන ලදී."
            : "Wallpaper updated successfully.",

        wallpaperRemoved: isSinhala
            ? "Default wallpaper නැවත සකස් කරන ලදී."
            : "Default wallpaper restored.",

        wallpaperTooLarge: isSinhala
            ? "කරුණාකර 1.5MB ට අඩු image එකක් තෝරන්න."
            : "Please select an image smaller than 1.5MB.",

        invalidImage: isSinhala
            ? "කරුණාකර JPG, PNG හෝ WebP image එකක් තෝරන්න."
            : "Please select a JPG, PNG or WebP image.",

        wallpaperFailed: isSinhala
            ? "Wallpaper එක save කිරීමට නොහැකි විය."
            : "Unable to save wallpaper."
    };

    const requestConfig = useCallback(() => ({
        headers: {
            Authorization: `Bearer ${getToken()}`
        }
    }), []);

    // WALLPAPER FUNCTIONS

    const changeWallpaper = (event) => {
        const file = event.target.files?.[0];

        if (!file) return;

        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        if (!allowedTypes.includes(file.type)) {
            setError(t.invalidImage);
            event.target.value = "";
            return;
        }

        if (file.size > MAX_WALLPAPER_SIZE) {
            setError(t.wallpaperTooLarge);
            event.target.value = "";
            return;
        }

        const reader = new FileReader();

        reader.onload = () => {
            try {
                const imageData = reader.result;

                if (typeof imageData !== "string") {
                    throw new Error("Invalid image");
                }

                localStorage.setItem(wallpaperKey, imageData);

                setWallpaper(imageData);
                setError("");
            } catch (err) {
                console.error("Wallpaper error:", err);
                setError(t.wallpaperFailed);
            }
        };

        reader.onerror = () => {
            setError(t.wallpaperFailed);
        };

        reader.readAsDataURL(file);

        event.target.value = "";
    };

    const resetWallpaper = () => {
        try {
            localStorage.removeItem(wallpaperKey);
            setWallpaper("");
            setError("");
        } catch (err) {
            console.error("Wallpaper reset error:", err);
            setError(t.wallpaperFailed);
        }
    };

    // LOAD CONVERSATIONS

    const loadConversations = useCallback(async () => {
        try {
            const response = await axios.get(
                `${API_URL}/chat/conversations`,
                requestConfig()
            );

            if (!response.data?.success) {
                throw new Error(
                    response.data?.message || t.failed
                );
            }

            const list = response.data.conversations || [];

            setConversations(list);

            const currentId = getConversationId(selectedRef.current);

            const current = list.find(
                (item) => getConversationId(item) === currentId
            );

            if (current) {
                selectedRef.current = current;
                setSelectedConversation(current);
            } else if (list.length > 0 && !selectedRef.current) {
                selectedRef.current = list[0];
                setSelectedConversation(list[0]);
            }

            return list;

        } catch (err) {
            setError(
                err.response?.data?.message ||
                err.message ||
                t.failed
            );

            return [];

        } finally {
            setLoading(false);
        }
    }, [requestConfig]);

    // LOAD MESSAGES

    const loadMessages = useCallback(async (conversation) => {
        const conversationId = getConversationId(conversation);

        if (!conversationId) return;

        setMessagesLoading(true);

        try {
            const response = await axios.get(
                `${API_URL}/chat/conversations/${conversationId}/messages`,
                requestConfig()
            );

            if (!response.data?.success) {
                throw new Error(
                    response.data?.message || t.failed
                );
            }

            setMessages(response.data.messages || []);

            await axios.patch(
                `${API_URL}/chat/conversations/${conversationId}/read`,
                {},
                requestConfig()
            );

            setConversations((previous) =>
                previous.map((item) =>
                    getConversationId(item) === conversationId
                        ? { ...item, unreadCount: 0 }
                        : item
                )
            );

        } catch (err) {
            setError(
                err.response?.data?.message ||
                err.message ||
                t.failed
            );

        } finally {
            setMessagesLoading(false);
        }
    }, [requestConfig]);

    // SELECT CONVERSATION

    const selectConversation = (conversation) => {
        selectedRef.current = conversation;
        setSelectedConversation(conversation);
        setMobileChatOpen(true);
        setError("");
    };

    // START CONVERSATION

    const startConversation = async () => {
        if (starting) return;

        setStarting(true);
        setError("");

        try {
            const response = await axios.post(
                `${API_URL}/chat/conversations`,
                {},
                requestConfig()
            );

            if (!response.data?.success) {
                throw new Error(
                    response.data?.message || t.startFailed
                );
            }

            const conversation =
                response.data.conversation ||
                response.data.data?.conversation ||
                response.data.data;

            if (!getConversationId(conversation)) {
                throw new Error(t.startFailed);
            }

            selectedRef.current = conversation;
            setSelectedConversation(conversation);
            setMobileChatOpen(true);

            await loadConversations();
            await loadMessages(conversation);

        } catch (err) {
            setError(
                err.response?.data?.message ||
                err.message ||
                t.startFailed
            );

        } finally {
            setStarting(false);
        }
    };

    // SEND MESSAGE

    const sendMessage = async (event) => {
        event.preventDefault();

        const text = message.trim();
        const conversationId =
            getConversationId(selectedConversation);

        if (!text || !conversationId || sending) return;

        setSending(true);
        setError("");

        try {
            const response = await axios.post(
                `${API_URL}/chat/conversations/${conversationId}/messages`,
                { message: text },
                requestConfig()
            );

            if (!response.data?.success) {
                throw new Error(
                    response.data?.message || t.sendFailed
                );
            }

            const newMessage =
                response.data.message ||
                response.data.data?.message;

            if (newMessage) {
                setMessages((previous) => {
                    const exists = previous.some(
                        (item) => item._id === newMessage._id
                    );

                    return exists
                        ? previous
                        : [...previous, newMessage];
                });
            } else {
                await loadMessages(selectedConversation);
            }

            setMessage("");
            await loadConversations();

        } catch (err) {
            setError(
                err.response?.data?.message ||
                err.message ||
                t.sendFailed
            );

        } finally {
            setSending(false);
        }
    };

    // INITIAL LOAD

    useEffect(() => {
        loadConversations();
    }, [loadConversations]);

    // LOAD SELECTED CONVERSATION MESSAGES

    useEffect(() => {
        if (selectedConversation) {
            loadMessages(selectedConversation);
        } else {
            setMessages([]);
        }
    }, [
        selectedConversation?._id,
        selectedConversation?.id,
        loadMessages
    ]);

    // SOCKET.IO CONNECTION

    useEffect(() => {
        const token = getToken();

        if (!token) return;

        const socket = io(`${SOCKET_URL}/chat`, {
            transports: ["websocket", "polling"],
            auth: { token }
        });

        socketRef.current = socket;

        socket.on("connect", () => {
            setSocketConnected(true);

            const conversationId =
                getConversationId(selectedRef.current);

            if (conversationId) {
                socket.emit("chat:join_conversation", {
                    conversationId
                });
            }
        });

        socket.on("disconnect", () => {
            setSocketConnected(false);
        });

        socket.on("connect_error", (err) => {
            console.error("Chat socket error:", err.message);
            setSocketConnected(false);
        });

        socket.on("chat:new_message", (newMessage) => {
            const activeId =
                getConversationId(selectedRef.current);

            const incomingId =
                getIncomingConversationId(newMessage);

            if (activeId && activeId === incomingId) {
                setMessages((previous) => {
                    const exists = previous.some(
                        (item) => item._id === newMessage._id
                    );

                    return exists
                        ? previous
                        : [...previous, newMessage];
                });

                if (
                    newMessage.sender?.role !== role
                ) {
                    axios.patch(
                        `${API_URL}/chat/conversations/${activeId}/read`,
                        {},
                        requestConfig()
                    ).catch(() => {});
                }
            }

            loadConversations();
        });

        socket.on("chat:conversation_updated", () => {
            loadConversations();
        });

        socket.on("chat:unread_updated", () => {
            loadConversations();
        });

        return () => {
            socket.disconnect();
            socketRef.current = null;
        };
    }, [role, loadConversations, requestConfig]);

    // JOIN / LEAVE CONVERSATION ROOM

    useEffect(() => {
        const socket = socketRef.current;

        const conversationId =
            getConversationId(selectedConversation);

        if (!socket || !socket.connected || !conversationId) {
            return;
        }

        socket.emit("chat:join_conversation", {
            conversationId
        });

        return () => {
            socket.emit("chat:leave_conversation", {
                conversationId
            });
        };
    }, [
        selectedConversation?._id,
        selectedConversation?.id,
        socketConnected
    ]);

    // AUTO SCROLL

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "end"
        });
    }, [messages]);

    // HELPERS

    const formatTime = (date) => {
        if (!date) return "";

        return new Date(date).toLocaleTimeString(
            isSinhala ? "si-LK" : "en-US",
            {
                hour: "2-digit",
                minute: "2-digit"
            }
        );
    };

    const getOtherParticipant = (conversation) => {
        if (conversation?.otherParticipant) {
            return conversation.otherParticipant;
        }

        return conversation?.participants?.find(
            (participant) => participant.role === "admin"
        ) || {
            name: t.admin,
            role: "admin"
        };
    };

    const getMessageText = (item) =>
        item.message || item.text || "";

    const unreadTotal = conversations.reduce(
        (total, item) =>
            total + Number(item.unreadCount || 0),
        0
    );

    // RENDER

    return (
        <DashboardLayout
            role={role}
            pageTitle={t.title}
        >
            <div className="support-chat-page">

                {/* PAGE HEADING */}

                <div className="support-chat-heading">
                    <div>
                        <h2>{t.title}</h2>
                        <p>{t.subtitle}</p>
                    </div>

                    <div className="support-chat-connection">
                        <span
                            className={`support-chat-dot ${
                                socketConnected ? "connected" : ""
                            }`}
                        />

                        {socketConnected
                            ? t.online
                            : t.offline}
                    </div>
                </div>

                {/* ERROR */}

                {error && (
                    <div className="support-chat-error">
                        <AlertCircle size={17} />

                        <span>{error}</span>

                        <button
                            type="button"
                            onClick={() => setError("")}
                        >
                            ×
                        </button>
                    </div>
                )}

                {/* MAIN CHAT */}

                <div
                    className={`support-chat-layout ${
                        mobileChatOpen ? "mobile-open" : ""
                    }`}
                >

                    {/* CONVERSATION SIDEBAR */}

                    <aside className="support-chat-list">

                        <div className="support-chat-list-header">
                            <div>
                                <h3>{t.conversations}</h3>
                                <span>{t.support}</span>
                            </div>

                            {unreadTotal > 0 && (
                                <span className="support-chat-total">
                                    {unreadTotal}
                                </span>
                            )}
                        </div>

                        <button
                            type="button"
                            className="support-chat-refresh"
                            onClick={loadConversations}
                            disabled={loading}
                        >
                            <RefreshCw
                                size={15}
                                className={
                                    loading ? "support-spin" : ""
                                }
                            />

                            {t.refresh}
                        </button>

                        {loading ? (
                            <div className="support-chat-empty">
                                <RefreshCw className="support-spin" />
                                <p>{t.loading}</p>
                            </div>
                        ) : conversations.length === 0 ? (
                            <div className="support-chat-empty">
                                <MessageCircle size={35} />

                                <strong>{t.noConversation}</strong>

                                <p>{t.noConversationText}</p>

                                <button
                                    type="button"
                                    onClick={startConversation}
                                    disabled={starting}
                                >
                                    {starting ? t.loading : t.start}
                                </button>
                            </div>
                        ) : (
                            <div className="support-chat-conversation-list">
                                {conversations.map((conversation) => {
                                    const participant =
                                        getOtherParticipant(conversation);

                                    const active =
                                        getConversationId(conversation) ===
                                        getConversationId(selectedConversation);

                                    return (
                                        <button
                                            type="button"
                                            key={getConversationId(conversation)}
                                            className={`support-chat-conversation ${
                                                active ? "active" : ""
                                            }`}
                                            onClick={() =>
                                                selectConversation(conversation)
                                            }
                                        >
                                            <div className="support-chat-avatar">
                                                <ShieldCheck size={21} />
                                            </div>

                                            <div className="support-chat-conversation-info">
                                                <strong>
                                                    {participant.name || t.admin}
                                                </strong>

                                                <span>
                                                    {conversation.lastMessage || t.support}
                                                </span>
                                            </div>

                                            {Number(conversation.unreadCount) > 0 && (
                                                <span className="support-chat-badge">
                                                    {conversation.unreadCount}
                                                </span>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        )}

                        {conversations.length > 0 && (
                            <button
                                type="button"
                                className="support-chat-new"
                                onClick={startConversation}
                                disabled={starting}
                            >
                                <MessageCircle size={16} />

                                {starting ? t.loading : t.start}
                            </button>
                        )}
                    </aside>

                    {/* CHAT WINDOW */}

                    <section className="support-chat-window">

                        {selectedConversation ? (
                            <>

                                {/* CHAT HEADER */}

                                <header className="support-chat-window-header">

                                    <button
                                        type="button"
                                        className="support-chat-back"
                                        onClick={() =>
                                            setMobileChatOpen(false)
                                        }
                                    >
                                        <ArrowLeft size={19} />
                                    </button>

                                    <div className="support-chat-avatar">
                                        <ShieldCheck size={21} />
                                    </div>

                                    <div className="support-chat-header-info">
                                        <strong>
                                            {getOtherParticipant(
                                                selectedConversation
                                            ).name || t.admin}
                                        </strong>

                                        <span>{t.support}</span>
                                    </div>

                                    {/* WALLPAPER CONTROLS */}

                                    <div className="support-wallpaper-actions">

                                        <input
                                            ref={wallpaperInputRef}
                                            type="file"
                                            accept="image/png,image/jpeg,image/webp"
                                            hidden
                                            onChange={changeWallpaper}
                                        />

                                        <button
                                            type="button"
                                            className="support-wallpaper-button"
                                            onClick={() =>
                                                wallpaperInputRef.current?.click()
                                            }
                                            title={t.changeWallpaper}
                                        >
                                            <ImagePlus size={17} />
                                            <span>{t.changeWallpaper}</span>
                                        </button>

                                        {wallpaper && (
                                            <button
                                                type="button"
                                                className="support-wallpaper-reset"
                                                onClick={resetWallpaper}
                                                title={t.defaultWallpaper}
                                            >
                                                <RotateCcw size={16} />
                                            </button>
                                        )}
                                    </div>
                                </header>

                                {/* MESSAGES AREA WITH WALLPAPER */}

                                <div
                                    className={`support-chat-messages ${
                                        wallpaper ? "has-wallpaper" : ""
                                    }`}
                                    style={
                                        wallpaper
                                            ? {
                                                backgroundImage: `
                                                    linear-gradient(
                                                        rgba(248,250,252,0.48),
                                                        rgba(248,250,252,0.48)
                                                    ),
                                                    url("${wallpaper}")
                                                `
                                            }
                                            : undefined
                                    }
                                >
                                    {messagesLoading ? (
                                        <div className="support-chat-empty">
                                            <RefreshCw className="support-spin" />
                                            <p>{t.loading}</p>
                                        </div>
                                    ) : messages.length === 0 ? (
                                        <div className="support-chat-empty">
                                            <MessageCircle size={35} />
                                            <p>{t.noConversationText}</p>
                                        </div>
                                    ) : (
                                        messages.map((item, index) => {
                                            const isMine =
                                                item.sender?.role === role;

                                            return (
                                                <div
                                                    key={item._id || index}
                                                    className={`support-message-row ${
                                                        isMine ? "mine" : "theirs"
                                                    }`}
                                                >
                                                    <div
                                                        className={`support-message ${
                                                            isMine ? "mine" : "theirs"
                                                        }`}
                                                    >
                                                        <p>
                                                            {getMessageText(item)}
                                                        </p>

                                                        <div className="support-message-meta">
                                                            <span>
                                                                {formatTime(item.createdAt)}
                                                            </span>

                                                            {isMine && (
                                                                <CheckCheck
                                                                    size={13}
                                                                    className={
                                                                        item.isRead
                                                                            ? "read"
                                                                            : ""
                                                                    }
                                                                />
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })
                                    )}

                                    <div ref={messagesEndRef} />
                                </div>

                                {/* MESSAGE INPUT */}

                                <form
                                    className="support-chat-composer"
                                    onSubmit={sendMessage}
                                >
                                    <input
                                        value={message}
                                        onChange={(event) =>
                                            setMessage(event.target.value)
                                        }
                                        placeholder={t.placeholder}
                                        maxLength={5000}
                                        autoComplete="off"
                                    />

                                    <button
                                        type="submit"
                                        disabled={!message.trim() || sending}
                                        aria-label={t.send}
                                    >
                                        <Send size={19} />
                                    </button>
                                </form>
                            </>
                        ) : (
                            <div className="support-chat-welcome">
                                <div>
                                    <MessageCircle size={42} />
                                </div>

                                <h2>{t.choose}</h2>

                                <p>{t.chooseText}</p>

                                {conversations.length === 0 && !loading && (
                                    <button
                                        type="button"
                                        onClick={startConversation}
                                        disabled={starting}
                                    >
                                        {starting ? t.loading : t.start}
                                    </button>
                                )}
                            </div>
                        )}
                    </section>
                </div>
            </div>
        </DashboardLayout>
    );
}

export default SupportChat;
