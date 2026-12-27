
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import {
    Bell,
    BellRing,
    CheckCheck,
    Clock,
    RefreshCw,
    AlertCircle,
    CheckCircle2,
    LoaderCircle,
    CalendarDays,
    FileText,
    Check
} from "lucide-react";

import DashboardLayout from "./DashboardLayout";
import "./NotificationsPage.css";

const API_URL = (
    import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/$/, "");

const getToken = () =>
    localStorage.getItem("nextgarage_token") ||
    sessionStorage.getItem("nextgarage_token");

const translations = {
    en: {
        title: "Notifications",
        eyebrow: "UPDATES & ALERTS",
        subtitle: "Stay updated with your latest account activities and important updates.",
        unread: "Unread Notifications",
        total: "Total Notifications",
        all: "All Notifications",
        latest: "Your latest notifications and updates",
        refresh: "Refresh",
        loading: "Loading notifications...",
        emptyTitle: "No Notifications Yet",
        emptyText: "New notifications and important updates will appear here.",
        read: "Read",
        markRead: "Mark as Read",
        markAll: "Mark All as Read",
        marked: "Notification marked as read.",
        markedAll: "All notifications marked as read.",
        loadError: "Unable to load notifications.",
        updateError: "Unable to update notification.",
        updateAllError: "Unable to mark all notifications as read.",
        general: "General Notification",
        new: "NEW",
        booking: "Booking",
        commission: "Commission",
        account: "Account",
        payment: "Payment",
        system: "System",
        types: {
            booking_created: "New Booking Request",
            booking_accepted: "Booking Accepted",
            booking_rejected: "Booking Rejected",
            booking_cancelled: "Booking Cancelled",
            price_submitted: "Price Submitted",
            price_confirmed: "Price Confirmed",
            price_disputed: "Price Disputed",
            commission_invoice: "New Commission Invoice",
            commission_payment_reminder: "Commission Payment Reminder",
            commission_payment_approved: "Commission Payment Approved",
            commission_payment_rejected: "Commission Payment Rejected",
            commission_payment_submitted: "Commission Payment Submitted",
            provider_verified: "Provider Verified",
            provider_rejected: "Provider Verification Rejected",
            account_updated: "Account Updated",
            new_message: "New Message"
        }
    },
    si: {
        title: "දැනුම්දීම්",
        eyebrow: "යාවත්කාලීන කිරීම් සහ ඇඟවීම්",
        subtitle: "ඔබගේ ගිණුමට අදාළ නවතම ක්‍රියාකාරකම් සහ වැදගත් යාවත්කාලීන කිරීම් මෙහි බලන්න.",
        unread: "කියවා නොමැති දැනුම්දීම්",
        total: "මුළු දැනුම්දීම්",
        all: "සියලුම දැනුම්දීම්",
        latest: "ඔබට ලැබුණු නවතම දැනුම්දීම්",
        refresh: "නැවත ලබාගන්න",
        loading: "දැනුම්දීම් ලබාගනිමින්...",
        emptyTitle: "දැනුම්දීම් නොමැත",
        emptyText: "ඔබට ලැබෙන නව දැනුම්දීම් සහ වැදගත් යාවත්කාලීන කිරීම් මෙහි පෙන්වනු ඇත.",
        read: "කියවා ඇත",
        markRead: "කියවූ ලෙස සලකුණු කරන්න",
        markAll: "සියල්ල කියවූ ලෙස සලකුණු කරන්න",
        marked: "දැනුම්දීම කියවූ ලෙස සලකුණු කරන ලදී.",
        markedAll: "සියලුම දැනුම්දීම් කියවූ ලෙස සලකුණු කරන ලදී.",
        loadError: "දැනුම්දීම් ලබාගැනීමට නොහැකි විය.",
        updateError: "දැනුම්දීම යාවත්කාලීන කිරීමට නොහැකි විය.",
        updateAllError: "සියලුම දැනුම්දීම් යාවත්කාලීන කිරීමට නොහැකි විය.",
        general: "සාමාන්‍ය දැනුම්දීම",
        new: "අලුත්",
        booking: "Booking",
        commission: "කොමිස් මුදල්",
        account: "ගිණුම",
        payment: "ගෙවීම්",
        system: "පද්ධතිය",
        types: {
            booking_created: "නව Booking ඉල්ලීමක්",
            booking_accepted: "Booking එක පිළිගෙන ඇත",
            booking_rejected: "Booking එක ප්‍රතික්ෂේප කර ඇත",
            booking_cancelled: "Booking එක අවලංගු කර ඇත",
            price_submitted: "මිල ඉදිරිපත් කර ඇත",
            price_confirmed: "මිල තහවුරු කර ඇත",
            price_disputed: "මිල පිළිබඳ ගැටලුවක්",
            commission_invoice: "නව Commission Invoice",
            commission_payment_reminder: "Commission ගෙවීම් මතක් කිරීම",
            commission_payment_approved: "Commission ගෙවීම අනුමතයි",
            commission_payment_rejected: "Commission ගෙවීම ප්‍රතික්ෂේපයි",
            commission_payment_submitted: "Commission ගෙවීම ඉදිරිපත් කර ඇත",
            provider_verified: "සේවා සපයන්නා තහවුරු කර ඇත",
            provider_rejected: "සේවා සපයන්නාගේ තහවුරු කිරීම ප්‍රතික්ෂේප කර ඇත",
            account_updated: "ගිණුම යාවත්කාලීන කර ඇත",
            new_message: "නව පණිවිඩයක්"
        }
    }
};

function NotificationsPage({ role }) {
    const navigate = useNavigate();
    const language = localStorage.getItem("nextgarage_language") === "si"
        ? "si"
        : "en";
    const isSinhala = language === "si";
    const t = translations[language];

    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [loading, setLoading] = useState(true);
    const [markingId, setMarkingId] = useState(null);
    const [markingAll, setMarkingAll] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const basePath = `${API_URL}/${role}/notifications`;
    const loginPath = `/login?role=${role}`;

    const authConfig = useCallback(() => ({
        headers: {
            Authorization: `Bearer ${getToken()}`
        }
    }), []);

    const handleAuthError = () => {
        localStorage.removeItem("nextgarage_token");
        sessionStorage.removeItem("nextgarage_token");
        navigate(loginPath);
    };

    const loadNotifications = useCallback(async () => {
        const token = getToken();

        if (!token) {
            navigate(loginPath);
            return;
        }

        setLoading(true);
        setError("");
        setMessage("");

        try {
            const response = await axios.get(basePath, authConfig());

            setNotifications(response.data?.notifications || []);
            setUnreadCount(
                Number(
                    response.data?.unreadCount ??
                    (response.data?.notifications || []).filter(
                        (item) => !item.isRead
                    ).length
                )
            );
        } catch (err) {
            console.error(`${role} notifications error:`, err);

            if (err.response?.status === 401) {
                handleAuthError();
                return;
            }

            setError(err.response?.data?.message || t.loadError);
        } finally {
            setLoading(false);
        }
    }, [authConfig, basePath, loginPath, navigate, role, t.loadError]);

    useEffect(() => {
        loadNotifications();
    }, [loadNotifications]);

    const markAsRead = async (notification) => {
        if (notification.isRead || markingId || markingAll) return;

        setMarkingId(notification._id);
        setError("");
        setMessage("");

        try {
            await axios.patch(
                `${basePath}/${notification._id}/read`,
                {},
                authConfig()
            );

            setNotifications((previous) =>
                previous.map((item) =>
                    item._id === notification._id
                        ? {
                            ...item,
                            isRead: true,
                            readAt: new Date().toISOString()
                        }
                        : item
                )
            );

            setUnreadCount((previous) => Math.max(0, previous - 1));
            setMessage(t.marked);
        } catch (err) {
            console.error("Mark notification read error:", err);

            if (err.response?.status === 401) {
                handleAuthError();
                return;
            }

            setError(err.response?.data?.message || t.updateError);
        } finally {
            setMarkingId(null);
        }
    };

    const markAllAsRead = async () => {
        if (unreadCount === 0 || markingAll || markingId) return;

        setMarkingAll(true);
        setError("");
        setMessage("");

        try {
            await axios.patch(
                `${basePath}/read-all`,
                {},
                authConfig()
            );

            setNotifications((previous) =>
                previous.map((item) => ({
                    ...item,
                    isRead: true,
                    readAt: item.readAt || new Date().toISOString()
                }))
            );

            setUnreadCount(0);
            setMessage(t.markedAll);
        } catch (err) {
            console.error("Mark all notifications read error:", err);

            if (err.response?.status === 401) {
                handleAuthError();
                return;
            }

            setError(err.response?.data?.message || t.updateAllError);
        } finally {
            setMarkingAll(false);
        }
    };

    const formatDate = (date) => {
        if (!date) return "-";

        const value = new Date(date);
        if (Number.isNaN(value.getTime())) return "-";

        return value.toLocaleString(
            isSinhala ? "si-LK" : "en-GB",
            {
                year: "numeric",
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit"
            }
        );
    };

    const getNotificationLabel = (type) =>
        t.types[type] || t.general;

    const getCategory = (type = "") => {
        if (type.startsWith("booking_") || type.startsWith("price_")) {
            return t.booking;
        }

        if (type.includes("commission")) {
            return t.commission;
        }

        if (type.includes("payment")) {
            return t.payment;
        }

        if (type.includes("provider") || type.includes("account")) {
            return t.account;
        }

        return t.system;
    };

    const getIcon = (type = "") => {
        if (type.startsWith("booking_") || type.startsWith("price_")) {
            return <BellRing size={22} />;
        }

        if (type.includes("commission") || type.includes("payment")) {
            return <FileText size={22} />;
        }

        return <Bell size={22} />;
    };

    return (
        <DashboardLayout
            role={role}
            pageTitle={t.title}
        >
            <div className="notifications-page">

                <div className="notifications-header">
                    <div>
                        <span className="notifications-eyebrow">
                            {t.eyebrow}
                        </span>
                        <h1>{t.title}</h1>
                        <p>{t.subtitle}</p>
                    </div>

                    <button
                        type="button"
                        className="notifications-refresh"
                        onClick={loadNotifications}
                        disabled={loading}
                    >
                        {loading ? (
                            <LoaderCircle
                                size={17}
                                className="notifications-spin"
                            />
                        ) : (
                            <RefreshCw size={17} />
                        )}
                        {t.refresh}
                    </button>
                </div>

                <div className="notifications-summary">
                    <div className="notifications-summary-icon">
                        <BellRing size={25} />
                    </div>

                    <div className="notifications-summary-unread">
                        <span>{t.unread}</span>
                        <h2>{unreadCount}</h2>
                    </div>

                    <div className="notifications-summary-total">
                        <span>{t.total}</span>
                        <strong>{notifications.length}</strong>
                    </div>
                </div>

                {error && (
                    <div className="notifications-alert error">
                        <AlertCircle size={19} />
                        <span>{error}</span>
                    </div>
                )}

                {message && (
                    <div className="notifications-alert success">
                        <CheckCircle2 size={19} />
                        <span>{message}</span>
                    </div>
                )}

                <section className="notifications-section">
                    <div className="notifications-section-heading">
                        <div>
                            <h2>{t.all}</h2>
                            <p>{t.latest}</p>
                        </div>

                        <div className="notifications-heading-actions">
                            <span className="notifications-count">
                                {notifications.length}
                            </span>

                            {unreadCount > 0 && (
                                <button
                                    type="button"
                                    className="notifications-mark-all"
                                    onClick={markAllAsRead}
                                    disabled={markingAll || markingId !== null}
                                >
                                    {markingAll ? (
                                        <LoaderCircle
                                            size={15}
                                            className="notifications-spin"
                                        />
                                    ) : (
                                        <Check size={15} />
                                    )}
                                    {t.markAll}
                                </button>
                            )}
                        </div>
                    </div>

                    {loading ? (
                        <div className="notifications-loading">
                            <LoaderCircle
                                size={36}
                                className="notifications-spin"
                            />
                            <p>{t.loading}</p>
                        </div>
                    ) : notifications.length === 0 ? (
                        <div className="notifications-empty">
                            <div className="notifications-empty-icon">
                                <Bell size={38} />
                            </div>
                            <h3>{t.emptyTitle}</h3>
                            <p>{t.emptyText}</p>
                        </div>
                    ) : (
                        <div className="notifications-list">
                            {notifications.map((notification) => (
                                <article
                                    className={`notification-card ${
                                        notification.isRead ? "read" : "unread"
                                    }`}
                                    key={notification._id}
                                >
                                    <div className="notification-icon">
                                        {getIcon(notification.type)}
                                    </div>

                                    <div className="notification-content">
                                        <div className="notification-title-row">
                                            <h3>
                                                {notification.title || getNotificationLabel(notification.type)}
                                            </h3>

                                            {!notification.isRead && (
                                                <span className="notification-new">
                                                    {t.new}
                                                </span>
                                            )}
                                        </div>

                                        <span className="notification-type">
                                            {getCategory(notification.type)}
                                            {" · "}
                                            {getNotificationLabel(notification.type)}
                                        </span>

                                        <p>{notification.message}</p>

                                        {notification.booking?.bookingNumber && (
                                            <div className="notification-booking">
                                                <FileText size={15} />
                                                <span>Booking Number:</span>
                                                <strong>
                                                    {notification.booking.bookingNumber}
                                                </strong>
                                            </div>
                                        )}

                                        <div className="notification-date">
                                            <CalendarDays size={15} />
                                            <span>
                                                {formatDate(notification.createdAt)}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="notification-action">
                                        {notification.isRead ? (
                                            <span className="notification-read-label">
                                                <CheckCheck size={16} />
                                                {t.read}
                                            </span>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => markAsRead(notification)}
                                                disabled={
                                                    markingId === notification._id ||
                                                    markingAll
                                                }
                                            >
                                                {markingId === notification._id ? (
                                                    <LoaderCircle
                                                        size={16}
                                                        className="notifications-spin"
                                                    />
                                                ) : (
                                                    <CheckCircle2 size={16} />
                                                )}
                                                {t.markRead}
                                            </button>
                                        )}
                                    </div>

                                    <div className="notification-time-icon">
                                        <Clock size={15} />
                                    </div>
                                </article>
                            ))}
                        </div>
                    )}
                </section>
            </div>
        </DashboardLayout>
    );
}

export default NotificationsPage;
