
import { useCallback, useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import axios from "axios";

import {
  MapPin,
  Navigation,
  LoaderCircle,
  AlertCircle,
  Search,
  CalendarDays,
  CreditCard,
  Bell,
  ArrowRight,
  MapPinned,
  ShieldCheck
} from "lucide-react";

import DashboardLayout from "../components/dashboard/DashboardLayout";
import "./CustomerDashboard.css";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

function CustomerDashboard() {
  const navigate = useNavigate();

  const language =
    localStorage.getItem("nextgarage_language") || "en";

  const translations = {
    en: {
      title: "Customer Dashboard",
      welcome: "Welcome back",
      customer: "Customer",
      subtitle: "Manage your vehicle service needs from one place.",
      locationTitle: "Your Current Location",
      locationDescription:
        "Your location helps us find nearby service providers.",
      detect: "Detect My Location",
      detecting: "Detecting location...",
      locationPlaceholder: "Your current location will appear here.",
      locationError: "Unable to detect your location.",
      permissionError:
        "Please allow location access in your browser settings.",
      locationUnavailable:
        "Location services are not supported by this browser.",
      quickActions: "Quick Actions",
      requestProvider: "Find a Service Provider",
      requestDescription:
        "Discover nearby garages and request vehicle services.",
      myBookings: "My Bookings",
      bookingsDescription:
        "View your service requests and booking details.",
      payments: "Payments",
      paymentsDescription:
        "View your payment history and payment details.",
      notifications: "Notifications",
      notificationsDescription:
        "Stay updated about your bookings and services.",
      getStarted: "Get Started",
      open: "Open",
      coordinates: "GPS Coordinates",
      locationReady: "Location detected successfully",
      locationPending: "Location not detected yet",
      safetyTitle: "Your vehicle service, made easier",
      safetyDescription:
        "Find service providers, manage bookings and keep track of your service activity through NextGarageLK.",
      account: "Customer Account"
    },

    si: {
      title: "පාරිභෝගික පාලක පුවරුව",
      welcome: "නැවතත් සාදරයෙන් පිළිගනිමු",
      customer: "පාරිභෝගිකයා",
      subtitle:
        "ඔබගේ වාහන සේවා අවශ්‍යතා එකම ස්ථානයකින් කළමනාකරණය කරගන්න.",
      locationTitle: "ඔබගේ වත්මන් ස්ථානය",
      locationDescription:
        "ඔබට ආසන්න සේවා සපයන්නන් සොයාගැනීමට ඔබගේ ස්ථානය උපකාරී වේ.",
      detect: "මගේ ස්ථානය හඳුනාගන්න",
      detecting: "ස්ථානය හඳුනාගනිමින්...",
      locationPlaceholder:
        "ඔබගේ වත්මන් ස්ථානය මෙහි පෙන්වනු ඇත.",
      locationError:
        "ඔබගේ ස්ථානය හඳුනාගැනීමට නොහැකි විය.",
      permissionError:
        "Browser settings තුළ Location permission ලබා දෙන්න.",
      locationUnavailable:
        "මෙම Browser එක Location පහසුකම සඳහා සහාය නොදක්වයි.",
      quickActions: "ඉක්මන් ක්‍රියාමාර්ග",
      requestProvider: "සේවා සපයන්නෙකු සොයන්න",
      requestDescription:
        "ඔබට ආසන්න Garage සහ වාහන සේවා සොයාගන්න.",
      myBookings: "මගේ වෙන් කිරීම්",
      bookingsDescription:
        "ඔබගේ සේවා ඉල්ලීම් සහ වෙන් කිරීම් විස්තර බලන්න.",
      payments: "ගෙවීම්",
      paymentsDescription:
        "ඔබගේ ගෙවීම් ඉතිහාසය සහ විස්තර බලන්න.",
      notifications: "දැනුම්දීම්",
      notificationsDescription:
        "ඔබගේ වෙන් කිරීම් සහ සේවා පිළිබඳ යාවත්කාලීන ලබාගන්න.",
      getStarted: "ආරම්භ කරන්න",
      open: "විවෘත කරන්න",
      coordinates: "GPS ඛණ්ඩාංක",
      locationReady: "ස්ථානය සාර්ථකව හඳුනාගන්නා ලදී",
      locationPending: "තවමත් ස්ථානය හඳුනාගෙන නොමැත",
      safetyTitle: "ඔබගේ වාහන සේවා දැන් වඩාත් පහසුයි",
      safetyDescription:
        "NextGarageLK හරහා සේවා සපයන්නන් සොයන්න, වෙන් කිරීම් කළමනාකරණය කරන්න සහ සේවා තොරතුරු නිරීක්ෂණය කරන්න.",
      account: "පාරිභෝගික ගිණුම"
    }
  };

  const t = translations[language === "si" ? "si" : "en"];

  const [account, setAccount] = useState(null);

  const [location, setLocation] = useState(null);
  const [locationName, setLocationName] = useState("");
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationError, setLocationError] = useState("");

  const detectLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setLocationError(t.locationUnavailable);
      return;
    }

    setLocationLoading(true);
    setLocationError("");

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const latitude = position.coords.latitude;
        const longitude = position.coords.longitude;

        setLocation({ latitude, longitude });

        try {
          const response = await axios.get(
            "https://api.bigdatacloud.net/data/reverse-geocode-client",
            {
              params: {
                latitude,
                longitude,
                localityLanguage: language === "si" ? "si" : "en"
              }
            }
          );

          const data = response.data;

          const readableName = [
            data.locality,
            data.city,
            data.principalSubdivision,
            data.countryName
          ]
            .filter(Boolean)
            .filter(
              (value, index, array) =>
                array.indexOf(value) === index
            )
            .join(", ");

          setLocationName(
            readableName || `${latitude}, ${longitude}`
          );
        } catch (error) {
          console.error("Reverse geocoding error:", error);
          setLocationName(`${latitude}, ${longitude}`);
        } finally {
          setLocationLoading(false);
        }
      },
      (error) => {
        console.error("Location detection error:", error);

        if (error.code === 1) {
          setLocationError(t.permissionError);
        } else {
          setLocationError(t.locationError);
        }

        setLocationLoading(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 20000,
        maximumAge: 10000
      }
    );
  }, [
    language,
    t.locationError,
    t.locationUnavailable,
    t.permissionError
  ]);

  useEffect(() => {
    const token =
      localStorage.getItem("nextgarage_token") ||
      sessionStorage.getItem("nextgarage_token");

    const role =
      localStorage.getItem("nextgarage_role") ||
      sessionStorage.getItem("nextgarage_role");

    if (!token || role !== "customer") {
      navigate("/login?role=customer", { replace: true });
      return;
    }

    const storedAccount =
      localStorage.getItem("nextgarage_account") ||
      sessionStorage.getItem("nextgarage_account");

    if (storedAccount) {
      try {
        setAccount(JSON.parse(storedAccount));
      } catch (error) {
        console.error("Account data error:", error);
        setAccount(null);
      }
    }

    detectLocation();
  }, [navigate, detectLocation]);

  const customerName =
    account?.name ||
    account?.customerName ||
    account?.fullName ||
    t.customer;

  const quickActions = [
    {
      title: t.requestProvider,
      description: t.requestDescription,
      icon: Search,
      path: "/customer/request-provider",
      className: "request"
    },
    {
      title: t.myBookings,
      description: t.bookingsDescription,
      icon: CalendarDays,
      path: "/customer/bookings",
      className: "bookings"
    },
    {
      title: t.payments,
      description: t.paymentsDescription,
      icon: CreditCard,
      path: "/customer/payments",
      className: "payments"
    },
    {
      title: t.notifications,
      description: t.notificationsDescription,
      icon: Bell,
      path: "/customer/notifications",
      className: "notifications"
    }
  ];

  return (
    <DashboardLayout
      role="customer"
      pageTitle={t.title}
    >
      <div className="customer-overview">

        {/* Welcome Banner */}
        <section className="customer-overview-welcome">
          <div className="customer-overview-welcome-content">
            <span className="customer-overview-eyebrow">
              {t.welcome}
            </span>

            <h1>{customerName}</h1>

            <p>{t.subtitle}</p>
          </div>

          <div className="customer-overview-welcome-icon">
            <Navigation size={48} />
          </div>
        </section>

        {/* Location Section */}
        <section className="customer-overview-location">
          <div className="customer-overview-section-heading">
            <div className="customer-overview-heading-icon">
              <MapPin size={21} />
            </div>

            <div>
              <h2>{t.locationTitle}</h2>
              <p>{t.locationDescription}</p>
            </div>
          </div>

          <div className="customer-overview-location-content">
            <div className="customer-overview-location-details">
              <div className="customer-overview-location-symbol">
                <MapPinned size={24} />
              </div>

              <div className="customer-overview-location-text">
                <strong>
                  {locationLoading
                    ? t.detecting
                    : locationName || t.locationPlaceholder}
                </strong>

                <span
                  className={
                    location
                      ? "customer-location-status success"
                      : "customer-location-status"
                  }
                >
                  {location ? (
                    <>
                      <ShieldCheck size={14} />
                      {t.locationReady}
                    </>
                  ) : (
                    <>
                      <AlertCircle size={14} />
                      {t.locationPending}
                    </>
                  )}
                </span>

                {location && (
                  <small>
                    {t.coordinates}:{" "}
                    {location.latitude.toFixed(6)},{" "}
                    {location.longitude.toFixed(6)}
                  </small>
                )}

                {locationError && (
                  <span className="customer-overview-location-error">
                    <AlertCircle size={14} />
                    {locationError}
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              className="customer-overview-detect-button"
              onClick={detectLocation}
              disabled={locationLoading}
            >
              {locationLoading ? (
                <LoaderCircle size={17} className="customer-overview-spin" />
              ) : (
                <MapPin size={17} />
              )}

              {locationLoading ? t.detecting : t.detect}
            </button>
          </div>
        </section>

        {/* Quick Actions */}
        <section className="customer-overview-actions">
          <div className="customer-overview-section-heading">
            <div className="customer-overview-heading-icon">
              <Navigation size={21} />
            </div>

            <div>
              <h2>{t.quickActions}</h2>
              <p>{t.subtitle}</p>
            </div>
          </div>

          <div className="customer-overview-action-grid">
            {quickActions.map((action) => {
              const Icon = action.icon;

              return (
                <Link
                  to={action.path}
                  className={`customer-overview-action-card ${action.className}`}
                  key={action.path}
                >
                  <div className="customer-overview-action-top">
                    <div className="customer-overview-action-icon">
                      <Icon size={23} />
                    </div>

                    <ArrowRight size={19} className="customer-overview-action-arrow" />
                  </div>

                  <h3>{action.title}</h3>

                  <p>{action.description}</p>

                  <span className="customer-overview-action-link">
                    {t.open}
                    <ArrowRight size={15} />
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Information Banner */}
        <section className="customer-overview-info">
          <div className="customer-overview-info-icon">
            <ShieldCheck size={28} />
          </div>

          <div>
            <h3>{t.safetyTitle}</h3>
            <p>{t.safetyDescription}</p>
          </div>
        </section>

      </div>
    </DashboardLayout>
  );
}

export default CustomerDashboard;
