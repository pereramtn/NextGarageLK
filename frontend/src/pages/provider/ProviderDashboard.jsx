
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";

import {
  CalendarDays,
  Clock,
  CheckCircle2,
  Wrench,
  RefreshCw,
  ArrowRight,
  AlertCircle,
  ClipboardList,
  Power,
  Wifi,
  WifiOff,
  LoaderCircle
} from "lucide-react";

import DashboardLayout from "../../components/dashboard/DashboardLayout";
import "./ProviderDashboard.css";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

function ProviderDashboard() {
  const navigate = useNavigate();

  const language =
    localStorage.getItem("nextgarage_language") || "en";

  const isSinhala = language === "si";

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [availabilityMessage, setAvailabilityMessage] = useState("");

  const [provider, setProvider] = useState(null);
  const [statistics, setStatistics] = useState(null);
  const [recentBookings, setRecentBookings] = useState([]);

  const getToken = () =>
    localStorage.getItem("nextgarage_token") ||
    sessionStorage.getItem("nextgarage_token");

  const getAuthConfig = () => ({
    headers: {
      Authorization: `Bearer ${getToken()}`
    }
  });

  const loadDashboard = async () => {
    const token = getToken();

    if (!token) {
      navigate("/login?role=provider");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const [statusResult, statisticsResult, bookingsResult] =
        await Promise.allSettled([
          axios.get(`${API_URL}/provider/status`, getAuthConfig()),
          axios.get(
            `${API_URL}/provider/bookings/statistics`,
            getAuthConfig()
          ),
          axios.get(
            `${API_URL}/provider/bookings?limit=5&sort=newest`,
            getAuthConfig()
          )
        ]);

      const failedAuth = [
        statusResult,
        statisticsResult,
        bookingsResult
      ].some(
        (result) =>
          result.status === "rejected" &&
          result.reason?.response?.status === 401
      );

      if (failedAuth) {
        localStorage.removeItem("nextgarage_token");
        localStorage.removeItem("nextgarage_role");
        localStorage.removeItem("nextgarage_account");

        sessionStorage.removeItem("nextgarage_token");
        sessionStorage.removeItem("nextgarage_role");
        sessionStorage.removeItem("nextgarage_account");

        navigate("/login?role=provider");
        return;
      }

      if (statusResult.status === "fulfilled") {
        const providerData = statusResult.value.data.provider;

        setProvider(providerData);

        if (providerData?.adminAccessStatus === "suspended") {
          setError(
            isSinhala
              ? "ඔබගේ ගිණුම තාවකාලිකව අත්හිටුවා ඇත."
              : "Your provider account has been suspended."
          );
        }

        if (
          providerData?.verificationStatus === "pending" ||
          providerData?.documentStatus === "submitted"
        ) {
          navigate("/provider-verification-pending");
          return;
        }

        if (providerData?.verificationStatus === "rejected") {
          navigate("/provider-verification-pending");
          return;
        }

        if (
          providerData?.businessDetailsStatus !== "submitted"
        ) {
          navigate("/provider-business-details");
          return;
        }
      } else {
        throw statusResult.reason;
      }

      if (statisticsResult.status === "fulfilled") {
        setStatistics(statisticsResult.value.data.statistics);
      }

      if (bookingsResult.status === "fulfilled") {
        setRecentBookings(
          bookingsResult.value.data.bookings || []
        );
      }
    } catch (err) {
      console.error("Provider dashboard error:", err);

      setError(
        err.response?.data?.message ||
          (isSinhala
            ? "Dashboard තොරතුරු ලබාගැනීමට නොහැකි විය."
            : "Unable to load dashboard information.")
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  // =====================================
  // PROVIDER AVAILABILITY
  // =====================================

  const canChangeAvailability =
    provider?.verificationStatus === "approved" &&
    provider?.documentStatus === "approved" &&
    provider?.isVerified === true &&
    provider?.adminAccessStatus !== "suspended" &&
    provider?.isBlocked !== true;

  const updateProviderAvailability = async () => {
    if (!canChangeAvailability || availabilityLoading) return;

    const newStatus = !provider.isActive;

    setAvailabilityLoading(true);
    setAvailabilityMessage("");

    try {
      const response = await axios.patch(
        `${API_URL}/provider/availability`,
        { isActive: newStatus },
        getAuthConfig()
      );

      setProvider((previous) => ({
        ...previous,
        isActive: response.data.isActive
      }));

      setAvailabilityMessage(
        response.data.message ||
          (isSinhala
            ? "Availability යාවත්කාලීන කරන ලදී."
            : "Availability updated successfully.")
      );
    } catch (err) {
      console.error("Availability update error:", err);

      setAvailabilityMessage(
        err.response?.data?.message ||
          (isSinhala
            ? "Availability වෙනස් කිරීමට නොහැකි විය."
            : "Unable to update availability.")
      );
    } finally {
      setAvailabilityLoading(false);
    }
  };

  const metricCards = [
    {
      title: isSinhala ? "මුළු Bookings" : "Total Bookings",
      value: statistics?.totalBookings ?? 0,
      icon: CalendarDays,
      className: "total"
    },
    {
      title: "Pending",
      value: statistics?.pending ?? 0,
      icon: Clock,
      className: "pending"
    },
    {
      title: "Accepted",
      value: statistics?.accepted ?? 0,
      icon: CheckCircle2,
      className: "accepted"
    },
    {
      title: isSinhala ? "සම්පූර්ණ කළ" : "Completed",
      value: statistics?.completed ?? 0,
      icon: Wrench,
      className: "completed"
    }
  ];

  const getBookingStatus = (status) => {
    const statusLabels = {
      pending: isSinhala ? "අපේක්ෂිතයි" : "Pending",
      accepted: isSinhala ? "පිළිගෙන ඇත" : "Accepted",
      rejected: isSinhala ? "ප්‍රතික්ෂේපයි" : "Rejected",
      in_progress: isSinhala ? "සේවාව සිදුවෙමින්" : "In Progress",
      awaiting_price_confirmation: isSinhala
        ? "මිල තහවුරු කිරීම"
        : "Awaiting Price",
      price_disputed: isSinhala
        ? "මිල පිළිබඳ ගැටලුවක්"
        : "Price Disputed",
      completed: isSinhala ? "සම්පූර්ණයි" : "Completed",
      cancelled: isSinhala ? "අවලංගුයි" : "Cancelled"
    };

    return statusLabels[status] || status;
  };

  const getProviderStatusLabel = () => {
    if (!provider) return "";

    if (provider.isBlocked) {
      return isSinhala ? "අවහිර කර ඇත" : "Blocked";
    }

    if (provider.adminAccessStatus === "suspended") {
      return isSinhala ? "අත්හිටුවා ඇත" : "Suspended";
    }

    if (provider.verificationStatus === "approved") {
      return isSinhala ? "අනුමත කර ඇත" : "Approved";
    }

    return isSinhala ? "තහවුරු වෙමින්" : "Under Review";
  };

  return (
    <DashboardLayout
      role="provider"
      pageTitle="Provider Dashboard"
    >
      <div className="provider-dashboard">

        {/* Welcome Section */}
        <div className="provider-welcome-section">
          <div>
            <p className="provider-welcome-label">
              {isSinhala ? "ආයුබෝවන්!" : "WELCOME BACK"}
            </p>

            <h1>
              {provider?.businessName ||
                provider?.name ||
                "Provider"}
            </h1>

            <p>
              {isSinhala
                ? "ඔබගේ සේවා සහ Booking තොරතුරු මෙතැනින් කළමනාකරණය කරන්න."
                : "Manage your services and booking activities from here."}
            </p>
          </div>

          <button
            className="provider-refresh-button"
            onClick={loadDashboard}
            disabled={loading}
          >
            <RefreshCw size={17} />
            Refresh
          </button>
        </div>

        {loading && (
          <div className="provider-dashboard-loading">
            <div className="provider-spinner"></div>
            <p>
              {isSinhala
                ? "තොරතුරු ලබාගනිමින්..."
                : "Loading dashboard..."}
            </p>
          </div>
        )}

        {!loading && error && (
          <div className="provider-dashboard-error">
            <AlertCircle size={20} />
            <span>{error}</span>
          </div>
        )}

        {!loading && provider && (
          <>
            {/* Account Verification Status */}
            <div className="provider-account-status">
              <div>
                <span className="provider-status-heading">
                  {isSinhala
                    ? "ගිණුමේ තත්ත්වය"
                    : "Account Verification Status"}
                </span>

                <strong>{getProviderStatusLabel()}</strong>
              </div>

              <span
                className={`provider-status-indicator ${
                  provider.verificationStatus === "approved" &&
                  provider.adminAccessStatus !== "suspended" &&
                  !provider.isBlocked
                    ? "approved"
                    : "pending"
                }`}
              />
            </div>

            {/* Availability Management */}
            <section className="provider-availability-card">
              <div className="provider-availability-info">
                <div className="provider-availability-icon">
                  {provider.isActive ? (
                    <Wifi size={25} />
                  ) : (
                    <WifiOff size={25} />
                  )}
                </div>

                <div>
                  <span className="provider-availability-label">
                    {isSinhala
                      ? "සේවා ලබාදීමේ තත්ත්වය"
                      : "Provider Availability"}
                  </span>

                  <h2
                    className={
                      provider.isActive ? "online-text" : "offline-text"
                    }
                  >
                    {provider.isActive
                      ? isSinhala
                        ? "ONLINE"
                        : "ONLINE"
                      : isSinhala
                        ? "OFFLINE"
                        : "OFFLINE"}
                  </h2>

                  <p>
                    {provider.isActive
                      ? isSinhala
                        ? "ඔබ පාරිභෝගිකයන්ට දර්ශනය වන අතර නව Bookings ලබාගත හැක."
                        : "Customers can find your business and send booking requests."
                      : isSinhala
                        ? "ඔබ දැනට පාරිභෝගිකයන්ට දර්ශනය නොවේ."
                        : "Your business is currently hidden from customers."}
                  </p>
                </div>
              </div>

              <div className="provider-availability-action">
                <span
                  className={`provider-availability-badge ${
                    provider.isActive ? "online" : "offline"
                  }`}
                >
                  {provider.isActive ? "● ONLINE" : "● OFFLINE"}
                </span>

                <button
                  type="button"
                  className={`provider-availability-button ${
                    provider.isActive ? "go-offline" : "go-online"
                  }`}
                  onClick={updateProviderAvailability}
                  disabled={
                    !canChangeAvailability || availabilityLoading
                  }
                >
                  {availabilityLoading ? (
                    <LoaderCircle size={18} className="availability-spinner" />
                  ) : (
                    <Power size={18} />
                  )}

                  {availabilityLoading
                    ? isSinhala
                      ? "යාවත්කාලීන කරමින්..."
                      : "Updating..."
                    : provider.isActive
                      ? isSinhala
                        ? "Go Offline"
                        : "Go Offline"
                      : isSinhala
                        ? "Go Online"
                        : "Go Online"}
                </button>
              </div>

              {!canChangeAvailability && (
                <div className="provider-availability-warning">
                  <AlertCircle size={17} />
                  <span>
                    {provider.isBlocked
                      ? isSinhala
                        ? "ඔබගේ ගිණුම Admin විසින් අවහිර කර ඇත."
                        : "Your account has been blocked by admin."
                      : provider.adminAccessStatus === "suspended"
                        ? isSinhala
                          ? "ඔබගේ ගිණුම අත්හිටුවා ඇත."
                          : "Your account is suspended."
                        : isSinhala
                          ? "Online වීමට පෙර Admin අනුමැතිය අවශ්‍යයි."
                          : "Admin approval is required before going online."}
                  </span>
                </div>
              )}

              {availabilityMessage && (
                <div className="provider-availability-message">
                  {availabilityMessage}
                </div>
              )}
            </section>

            {/* Booking Statistics */}
            <section className="provider-dashboard-section">
              <div className="provider-section-heading">
                <div>
                  <h2>
                    {isSinhala ? "Booking සාරාංශය" : "Booking Overview"}
                  </h2>

                  <p>
                    {isSinhala
                      ? "ඔබගේ Booking තොරතුරු"
                      : "Your booking performance at a glance"}
                  </p>
                </div>
              </div>

              <div className="provider-metrics-grid">
                {metricCards.map((card) => {
                  const Icon = card.icon;

                  return (
                    <div
                      className={`provider-metric-card ${card.className}`}
                      key={card.title}
                    >
                      <div className="provider-metric-icon">
                        <Icon size={23} />
                      </div>

                      <div>
                        <p>{card.title}</p>
                        <h3>{card.value}</h3>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Recent Bookings */}
            <section className="provider-dashboard-section">
              <div className="provider-section-heading">
                <div>
                  <h2>
                    {isSinhala ? "මෑතකාලීන Bookings" : "Recent Bookings"}
                  </h2>

                  <p>
                    {isSinhala
                      ? "ඔබ වෙත ලැබුණු නවතම Booking"
                      : "Your latest customer booking requests"}
                  </p>
                </div>

                <button
                  className="provider-view-all-button"
                  onClick={() => navigate("/provider/bookings")}
                >
                  {isSinhala ? "සියල්ල බලන්න" : "View All"}
                  <ArrowRight size={16} />
                </button>
              </div>

              <div className="provider-bookings-container">
                {recentBookings.length > 0 ? (
                  <div className="provider-bookings-list">
                    {recentBookings.map((booking) => (
                      <div
                        className="provider-booking-row"
                        key={booking._id}
                      >
                        <div className="provider-booking-icon">
                          <ClipboardList size={21} />
                        </div>

                        <div className="provider-booking-info">
                          <strong>
                            {booking.bookingNumber ||
                              booking.customerName ||
                              "Booking"}
                          </strong>

                          <span>
                            {booking.customerName}
                            {" • "}
                            {booking.vehicleType}
                          </span>
                        </div>

                        <span
                          className={`provider-booking-status status-${booking.status}`}
                        >
                          {getBookingStatus(booking.status)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="provider-empty-bookings">
                    <CalendarDays size={35} />

                    <h3>
                      {isSinhala ? "තවම Bookings නැත" : "No Bookings Yet"}
                    </h3>

                    <p>
                      {isSinhala
                        ? "ඔබට ලැබෙන Booking මෙහි දර්ශනය වේ."
                        : "New booking requests will appear here."}
                    </p>
                  </div>
                )}
              </div>
            </section>

            {/* Additional Statistics */}
            <section className="provider-extra-stats">
              <div>
                <span>{isSinhala ? "ප්‍රතික්ෂේප කළ" : "Rejected"}</span>
                <strong>{statistics?.rejected ?? 0}</strong>
              </div>

              <div>
                <span>{isSinhala ? "සේවාව සිදුවෙමින්" : "In Progress"}</span>
                <strong>{statistics?.in_progress ?? 0}</strong>
              </div>

              <div>
                <span>{isSinhala ? "මිල තහවුරු කිරීම" : "Awaiting Price"}</span>
                <strong>
                  {statistics?.awaiting_price_confirmation ?? 0}
                </strong>
              </div>
            </section>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}

export default ProviderDashboard;
