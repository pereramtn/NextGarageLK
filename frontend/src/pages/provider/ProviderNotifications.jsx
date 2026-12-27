
import { useEffect, useState } from "react";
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
  FileText
} from "lucide-react";

import DashboardLayout from "../../components/dashboard/DashboardLayout";
import "./ProviderNotifications.css";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

function ProviderNotifications() {
  const navigate = useNavigate();

  const language =
    localStorage.getItem("nextgarage_language") || "en";

  const isSinhala = language === "si";

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [markingId, setMarkingId] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const getToken = () =>
    localStorage.getItem("nextgarage_token") ||
    sessionStorage.getItem("nextgarage_token");

  const getAuthConfig = () => ({
    headers: {
      Authorization: `Bearer ${getToken()}`
    }
  });

  const formatDate = (date) => {
    if (!date) return "-";

    return new Date(date).toLocaleString(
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

  const loadNotifications = async () => {
    const token = getToken();

    if (!token) {
      navigate("/login?role=provider");
      return;
    }

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await axios.get(
        `${API_URL}/provider/notifications`,
        getAuthConfig()
      );

      setNotifications(response.data.notifications || []);
      setUnreadCount(response.data.unreadCount || 0);
    } catch (err) {
      console.error("Provider notifications error:", err);

      if (err.response?.status === 401) {
        localStorage.removeItem("nextgarage_token");
        sessionStorage.removeItem("nextgarage_token");
        navigate("/login?role=provider");
        return;
      }

      setError(
        err.response?.data?.message ||
          (isSinhala
            ? "දැනුම්දීම් ලබාගැනීමට නොහැකි විය."
            : "Unable to load notifications.")
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const markAsRead = async (notification) => {
    if (notification.isRead || markingId) return;

    setMarkingId(notification._id);
    setError("");
    setMessage("");

    try {
      await axios.patch(
        `${API_URL}/provider/notifications/${notification._id}/read`,
        {},
        getAuthConfig()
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

      setMessage(
        isSinhala
          ? "දැනුම්දීම කියවූ ලෙස සලකුණු කරන ලදී."
          : "Notification marked as read."
      );
    } catch (err) {
      console.error("Mark notification as read error:", err);

      if (err.response?.status === 401) {
        localStorage.removeItem("nextgarage_token");
        sessionStorage.removeItem("nextgarage_token");
        navigate("/login?role=provider");
        return;
      }

      setError(
        err.response?.data?.message ||
          (isSinhala
            ? "දැනුම්දීම යාවත්කාලීන කිරීමට නොහැකි විය."
            : "Unable to update notification.")
      );
    } finally {
      setMarkingId(null);
    }
  };

  const getNotificationLabel = (type) => {
    const labels = {
      booking_created: isSinhala
        ? "නව Booking ඉල්ලීමක්"
        : "New Booking Request",
      booking_accepted: isSinhala
        ? "Booking එක පිළිගෙන ඇත"
        : "Booking Accepted",
      booking_rejected: isSinhala
        ? "Booking එක ප්‍රතික්ෂේප කර ඇත"
        : "Booking Rejected",
      booking_cancelled: isSinhala
        ? "Booking එක අවලංගු කර ඇත"
        : "Booking Cancelled",
      price_submitted: isSinhala
        ? "මිල ඉදිරිපත් කර ඇත"
        : "Price Submitted",
      price_confirmed: isSinhala
        ? "මිල තහවුරු කර ඇත"
        : "Price Confirmed",
      price_disputed: isSinhala
        ? "මිල පිළිබඳ ගැටලුවක්"
        : "Price Disputed",
      commission_invoice: isSinhala
        ? "නව Commission Invoice"
        : "New Commission Invoice",
      commission_payment_reminder: isSinhala
        ? "Commission ගෙවීම් මතක් කිරීම"
        : "Commission Payment Reminder",
      commission_payment_approved: isSinhala
        ? "Commission ගෙවීම අනුමතයි"
        : "Commission Payment Approved",
      commission_payment_rejected: isSinhala
        ? "Commission ගෙවීම ප්‍රතික්ෂේපයි"
        : "Commission Payment Rejected"
    };

    return labels[type] || (
      isSinhala ? "සාමාන්‍ය දැනුම්දීම" : "General Notification"
    );
  };

  return (
    <DashboardLayout
      role="provider"
      pageTitle={isSinhala ? "දැනුම්දීම්" : "Notifications"}
    >
      <div className="provider-notifications-page">

        <div className="provider-notifications-header">
          <div>
            <span className="provider-notifications-eyebrow">
              {isSinhala ? "යාවත්කාලීන කිරීම්" : "UPDATES & ALERTS"}
            </span>

            <h1>
              {isSinhala ? "දැනුම්දීම්" : "Notifications"}
            </h1>

            <p>
              {isSinhala
                ? "ඔබගේ Booking සහ ගිණුමට අදාළ දැනුම්දීම් මෙහි බලන්න."
                : "Stay updated with your booking requests and account notifications."}
            </p>
          </div>

          <button
            type="button"
            className="provider-notifications-refresh"
            onClick={loadNotifications}
            disabled={loading}
          >
            {loading ? (
              <LoaderCircle className="provider-notifications-spin" size={17} />
            ) : (
              <RefreshCw size={17} />
            )}

            {isSinhala ? "Refresh" : "Refresh"}
          </button>
        </div>

        <div className="provider-notifications-summary">
          <div className="provider-notification-summary-icon">
            <BellRing size={25} />
          </div>

          <div>
            <span>
              {isSinhala ? "කියවා නොමැති දැනුම්දීම්" : "Unread Notifications"}
            </span>

            <h2>{unreadCount}</h2>
          </div>

          <div className="provider-notification-summary-total">
            <span>
              {isSinhala ? "මුළු දැනුම්දීම්" : "Total Notifications"}
            </span>

            <strong>{notifications.length}</strong>
          </div>
        </div>

        {error && (
          <div className="provider-notifications-alert error">
            <AlertCircle size={19} />
            {error}
          </div>
        )}

        {message && (
          <div className="provider-notifications-alert success">
            <CheckCircle2 size={19} />
            {message}
          </div>
        )}

        <section className="provider-notifications-section">
          <div className="provider-notifications-section-heading">
            <div>
              <h2>
                {isSinhala ? "සියලුම දැනුම්දීම්" : "All Notifications"}
              </h2>

              <p>
                {isSinhala
                  ? "ඔබට ලැබුණු නවතම දැනුම්දීම්"
                  : "Your latest notifications and updates"}
              </p>
            </div>

            <span className="provider-notifications-count">
              {notifications.length}
            </span>
          </div>

          {loading ? (
            <div className="provider-notifications-loading">
              <LoaderCircle
                size={36}
                className="provider-notifications-spin"
              />

              <p>
                {isSinhala
                  ? "දැනුම්දීම් ලබාගනිමින්..."
                  : "Loading notifications..."}
              </p>
            </div>
          ) : notifications.length === 0 ? (
            <div className="provider-notifications-empty">
              <div className="provider-notifications-empty-icon">
                <Bell size={38} />
              </div>

              <h3>
                {isSinhala
                  ? "දැනුම්දීම් නොමැත"
                  : "No Notifications Yet"}
              </h3>

              <p>
                {isSinhala
                  ? "ඔබට ලැබෙන නව Booking සහ අනෙකුත් දැනුම්දීම් මෙහි පෙන්වනු ඇත."
                  : "New booking requests and other updates will appear here."}
              </p>
            </div>
          ) : (
            <div className="provider-notifications-list">
              {notifications.map((notification) => (
                <div
                  className={`provider-notification-card ${
                    notification.isRead ? "read" : "unread"
                  }`}
                  key={notification._id}
                >
                  <div className="provider-notification-icon">
                    {notification.type === "booking_created" ? (
                      <BellRing size={22} />
                    ) : (
                      <FileText size={22} />
                    )}
                  </div>

                  <div className="provider-notification-content">
                    <div className="provider-notification-title-row">
                      <h3>{notification.title}</h3>

                      {!notification.isRead && (
                        <span className="provider-notification-new">
                          {isSinhala ? "අලුත්" : "NEW"}
                        </span>
                      )}
                    </div>

                    <span className="provider-notification-type">
                      {getNotificationLabel(notification.type)}
                    </span>

                    <p>{notification.message}</p>

                    {notification.booking?.bookingNumber && (
                      <div className="provider-notification-booking">
                        <FileText size={15} />

                        <span>
                          {isSinhala ? "Booking අංකය:" : "Booking Number:"}
                        </span>

                        <strong>
                          {notification.booking.bookingNumber}
                        </strong>
                      </div>
                    )}

                    <div className="provider-notification-date">
                      <CalendarDays size={15} />
                      <span>{formatDate(notification.createdAt)}</span>
                    </div>
                  </div>

                  <div className="provider-notification-action">
                    {notification.isRead ? (
                      <span className="provider-notification-read-label">
                        <CheckCheck size={16} />
                        {isSinhala ? "කියවා ඇත" : "Read"}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => markAsRead(notification)}
                        disabled={markingId === notification._id}
                      >
                        {markingId === notification._id ? (
                          <LoaderCircle
                            size={16}
                            className="provider-notifications-spin"
                          />
                        ) : (
                          <CheckCircle2 size={16} />
                        )}

                        {isSinhala ? "කියවූ ලෙස සලකුණු කරන්න" : "Mark as Read"}
                      </button>
                    )}
                  </div>

                  <div className="provider-notification-time-icon">
                    <Clock size={15} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </DashboardLayout>
  );
}

export default ProviderNotifications;
