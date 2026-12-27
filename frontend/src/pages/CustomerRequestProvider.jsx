
import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";

import {
  Search,
  MapPin,
  Navigation,
  LoaderCircle,
  AlertCircle,
  Star,
  MapPinned,
  Wrench,
  Car,
  CalendarCheck,
  ArrowUpDown,
  RefreshCw,
  CheckCircle,
  X,
  Phone,
  User,
  FileText,
  Send
} from "lucide-react";

import DashboardLayout from "../components/dashboard/DashboardLayout";
import "./CustomerRequestProvider.css";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// =====================================
// STORED ACCOUNT
// =====================================

const getStoredAccount = () => {
  const account =
    localStorage.getItem("nextgarage_account") ||
    sessionStorage.getItem("nextgarage_account");

  try {
    return account ? JSON.parse(account) : null;
  } catch {
    return null;
  }
};

// =====================================
// GUEST ACCESS TOKEN
// =====================================

const getGuestAccessToken = () => {
  let guestToken = localStorage.getItem("nextgarage_guest_token");

  if (!guestToken) {
    if (!window.crypto?.getRandomValues) {
      throw new Error(
        "Secure token generation is not supported by this browser."
      );
    }

    const randomBytes = new Uint8Array(32);
    window.crypto.getRandomValues(randomBytes);

    guestToken = Array.from(randomBytes)
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");

    localStorage.setItem("nextgarage_guest_token", guestToken);
  }

  return guestToken;
};

// =====================================
// COMPONENT
// =====================================

function CustomerRequestProvider() {
  const language =
    localStorage.getItem("nextgarage_language") || "en";

  const isSinhala = language === "si";

  const t = {
    title: isSinhala
      ? "සේවා සපයන්නෙකු සොයන්න"
      : "Find a Service Provider",

    subtitle: isSinhala
      ? "ඔබට ආසන්න Garage සහ වාහන සේවා සොයාගන්න."
      : "Discover nearby garages and vehicle service providers.",

    location: isSinhala ? "ඔබගේ ස්ථානය" : "Your Location",

    detect: isSinhala ? "ස්ථානය හඳුනාගන්න" : "Detect Location",

    detecting: isSinhala ? "හඳුනාගනිමින්..." : "Detecting...",

    locationPlaceholder: isSinhala
      ? "ඔබගේ ස්ථානය හඳුනාගෙන නොමැත."
      : "Your location has not been detected.",

    permissionError: isSinhala
      ? "Browser settings තුළ Location permission ලබා දෙන්න."
      : "Please allow location access in your browser settings.",

    locationError: isSinhala
      ? "ස්ථානය හඳුනාගැනීමට නොහැකි විය."
      : "Unable to detect your location.",

    unavailable: isSinhala
      ? "මෙම browser එක Location සඳහා සහාය නොදක්වයි."
      : "Location is not supported by this browser.",

    search: isSinhala
      ? "Garage නම සොයන්න..."
      : "Search garage name...",

    sort: isSinhala ? "අනුපිළිවෙළ" : "Sort by",

    nearest: isSinhala ? "ආසන්නතම" : "Nearest",

    topRated: isSinhala
      ? "ඉහළම ශ්‍රේණිගත කිරීම්"
      : "Top Rated",

    az: isSinhala ? "නම අනුව (A-Z)" : "Name (A-Z)",

    providers: isSinhala
      ? "ලබාගත හැකි සේවා සපයන්නන්"
      : "Available Service Providers",

    loading: isSinhala
      ? "සේවා සපයන්නන් සොයමින්..."
      : "Finding service providers...",

    noProviders: isSinhala
      ? "ඔබගේ ප්‍රදේශයේ සේවා සපයන්නන් හමු නොවීය."
      : "No service providers found within 10 km.",

    detectFirst: isSinhala
      ? "සේවා සපයන්නන් බැලීමට පළමුව ඔබගේ ස්ථානය හඳුනාගන්න."
      : "Detect your location first to find nearby providers.",

    tryAgain: isSinhala ? "නැවත උත්සාහ කරන්න" : "Try Again",

    book: isSinhala ? "සේවාවක් වෙන්කරගන්න" : "Book Service",

    services: isSinhala ? "ලබාදෙන සේවා" : "Available Services",

    noServices: isSinhala
      ? "සේවා විස්තර නොමැත."
      : "No services listed.",

    reviews: isSinhala ? "සමාලෝචන" : "reviews",

    km: isSinhala ? "කි.මී." : "km away",

    vehicleTypes: isSinhala ? "වාහන වර්ග" : "Vehicle Types",

    noDescription: isSinhala
      ? "ව්‍යාපාර විස්තර ලබාදී නොමැත."
      : "No business description available.",

    fixed: isSinhala ? "ස්ථාවර මිල" : "Fixed price",

    starting: isSinhala ? "ආරම්භක මිල" : "Starting from",

    quote: isSinhala ? "මිල විමසන්න" : "Request a quote",

    success: isSinhala
      ? "Booking request එක සාර්ථකව යවන ලදී."
      : "Booking request submitted successfully.",

    bookingNumber: isSinhala ? "Booking අංකය" : "Booking Number",

    close: isSinhala ? "වසන්න" : "Close",

    retry: isSinhala ? "නැවත පූරණය කරන්න" : "Reload",

    name: isSinhala ? "ඔබගේ නම" : "Your Name",

    phone: isSinhala ? "දුරකථන අංකය" : "Phone Number",

    vehicleType: isSinhala ? "වාහන වර්ගය" : "Vehicle Type",

    vehicleNumber: isSinhala ? "වාහන අංකය" : "Vehicle Number",

    issue: isSinhala ? "වාහනයේ ගැටලුව" : "Describe Your Issue",

    submit: isSinhala
      ? "Booking Request යවන්න"
      : "Submit Booking Request",

    cancel: isSinhala ? "අවලංගු කරන්න" : "Cancel",

    bookingTitle: isSinhala
      ? "සේවාවක් වෙන්කරගන්න"
      : "Book a Service",

    required: isSinhala
      ? "කරුණාකර අවශ්‍ය තොරතුරු සියල්ල ඇතුළත් කරන්න."
      : "Please complete all required fields.",

    bookingError: isSinhala
      ? "Booking request එක යැවීමට නොහැකි විය."
      : "Unable to submit your booking request.",

    submitting: isSinhala ? "යවමින්..." : "Submitting...",

    selectVehicle: isSinhala
      ? "වාහන වර්ගය තෝරන්න"
      : "Select vehicle type",

    locationRequired: isSinhala
      ? "Booking කිරීමට පෙර ඔබගේ ස්ථානය හඳුනාගන්න."
      : "Please detect your location before booking."
  };

  const [account] = useState(getStoredAccount);

  const [location, setLocation] = useState(null);
  const [locationName, setLocationName] = useState("");
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationError, setLocationError] = useState("");

  const [providers, setProviders] = useState([]);
  const [providersLoading, setProvidersLoading] = useState(false);
  const [providersError, setProvidersError] = useState("");

  const [sort, setSort] = useState("nearest");
  const [searchTerm, setSearchTerm] = useState("");

  const [selectedProvider, setSelectedProvider] = useState(null);
  const [selectedService, setSelectedService] = useState(null);

  const [bookingSuccess, setBookingSuccess] = useState("");
  const [bookingError, setBookingError] = useState("");
  const [bookingLoading, setBookingLoading] = useState(false);

  const [bookingForm, setBookingForm] = useState({
    customerName:
      account?.name || account?.fullName || "",

    customerPhone:
      account?.phone || account?.phoneNumber || "",

    vehicleType: "",
    vehicleNumber: "",
    issueDescription: ""
  });

  // =====================================
  // LOCATION DETECTION
  // =====================================

  const detectLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setLocationError(t.unavailable);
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
                localityLanguage: isSinhala ? "si" : "en"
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

        setLocationError(
          error.code === 1
            ? t.permissionError
            : t.locationError
        );

        setLocationLoading(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 20000,
        maximumAge: 10000
      }
    );
  }, [isSinhala]);

  // Allow guest users to open this page.
  useEffect(() => {
    detectLocation();
  }, [detectLocation]);

  // =====================================
  // FETCH NEARBY PROVIDERS
  // =====================================

  const fetchProviders = useCallback(async () => {
    if (!location) return;

    setProvidersLoading(true);
    setProvidersError("");

    try {
      const response = await axios.get(
        `${API_URL}/customer/providers/nearby`,
        {
          params: {
            longitude: location.longitude,
            latitude: location.latitude,
            maxDistanceKm: 10,
            sort,
            page: 1,
            limit: 10
          }
        }
      );

      const data = response.data;

      const providerList =
        Array.isArray(data?.providers)
          ? data.providers
          : Array.isArray(data?.data?.providers)
            ? data.data.providers
            : Array.isArray(data?.data)
              ? data.data
              : Array.isArray(data?.results)
                ? data.results
                : [];

      setProviders(providerList);
    } catch (error) {
      console.error("Provider loading error:", error);

      setProvidersError(
        error.response?.data?.message ||
          (isSinhala
            ? "සේවා සපයන්නන් ලබාගැනීමේදී දෝෂයක් ඇතිවිය."
            : "Unable to load service providers.")
      );
    } finally {
      setProvidersLoading(false);
    }
  }, [location, sort, isSinhala]);

  useEffect(() => {
    if (location) {
      fetchProviders();
    }
  }, [location, fetchProviders]);

  // =====================================
  // FILTER PROVIDERS
  // =====================================

  const filteredProviders = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase();

    if (!keyword) return providers;

    return providers.filter((provider) => {
      const name =
        provider.businessName ||
        provider.name ||
        "";

      const address = provider.businessAddress || "";

      const businessMatches =
        name.toLowerCase().includes(keyword) ||
        address.toLowerCase().includes(keyword);

      const serviceMatches = (provider.services || []).some(
        (service) => {
          const serviceName = service.serviceName || "";
          const category = service.category || "";
          const description = service.description || "";

          return (
            serviceName.toLowerCase().includes(keyword) ||
            category.toLowerCase().includes(keyword) ||
            description.toLowerCase().includes(keyword)
          );
        }
      );

      return businessMatches || serviceMatches;
    });
  }, [providers, searchTerm]);

  // =====================================
  // IMAGE URL
  // =====================================

  const getImageUrl = (imagePath) => {
    if (!imagePath) return "";

    if (
      imagePath.startsWith("http://") ||
      imagePath.startsWith("https://")
    ) {
      return imagePath;
    }

    const serverUrl = API_URL.replace(/\/api\/?$/, "");

    return `${serverUrl}/${imagePath.replace(/^\/+/, "")}`;
  };

  // =====================================
  // PRICE FORMAT
  // =====================================

  const formatPrice = (service) => {
    if (service.priceType === "quote") {
      return t.quote;
    }

    const price = Number(
      service.basePrice || 0
    ).toLocaleString("en-US");

    if (service.priceType === "starting_from") {
      return `${t.starting}: Rs. ${price}`;
    }

    return `${t.fixed}: Rs. ${price}`;
  };

  // =====================================
  // OPEN BOOKING FORM
  // =====================================

  const handleBookService = (provider, service) => {
    if (!location) {
      setLocationError(t.locationRequired);
      return;
    }

    setSelectedProvider(provider);
    setSelectedService(service);
    setBookingError("");

    setBookingForm({
      customerName:
        account?.name || account?.fullName || "",

      customerPhone:
        account?.phone || account?.phoneNumber || "",

      vehicleType: "",
      vehicleNumber: "",
      issueDescription: ""
    });
  };

  const closeBookingForm = () => {
    if (bookingLoading) return;

    setSelectedProvider(null);
    setSelectedService(null);
    setBookingError("");
  };

  const handleBookingChange = (event) => {
    const { name, value } = event.target;

    setBookingForm((previous) => ({
      ...previous,
      [name]: value
    }));
  };

  // =====================================
  // SUBMIT BOOKING
  // GUEST TOKEN AUTHENTICATION
  // =====================================

  const handleBookingSubmit = async (event) => {
    event.preventDefault();

    if (
      !bookingForm.customerName.trim() ||
      !bookingForm.customerPhone.trim() ||
      !bookingForm.vehicleType ||
      !bookingForm.issueDescription.trim()
    ) {
      setBookingError(t.required);
      return;
    }

    if (!selectedProvider?._id) {
      setBookingError(t.bookingError);
      return;
    }

    if (!location) {
      setBookingError(t.locationRequired);
      return;
    }

    try {
      setBookingLoading(true);
      setBookingError("");

      // Create or retrieve the persistent guest token.
      const guestAccessToken = getGuestAccessToken();

      // Generate an idempotency key for this request.
      const idempotencyKey =
        globalThis.crypto?.randomUUID?.() ||
        `${Date.now()}-${Math.random().toString(36).slice(2)}`;

      const payload = {
        providerId: selectedProvider._id,

        ...(selectedService?._id
          ? { serviceId: selectedService._id }
          : {}),

        customerName: bookingForm.customerName.trim(),
        customerPhone: bookingForm.customerPhone.trim(),

        vehicleType: bookingForm.vehicleType,
        vehicleNumber: bookingForm.vehicleNumber.trim(),

        issueDescription: bookingForm.issueDescription.trim(),

        longitude: location.longitude,
        latitude: location.latitude,

        locationAddress: locationName || ""
      };

      const response = await axios.post(
        `${API_URL}/customer/bookings`,
        payload,
        {
          headers: {
            "Content-Type": "application/json",

            "x-guest-access-token": guestAccessToken,

            "Idempotency-Key": idempotencyKey
          }
        }
      );

      const booking =
        response.data?.booking ||
        response.data?.data?.booking ||
        response.data?.data ||
        response.data;

      const returnedGuestToken =
        response.data?.guestAccessToken || guestAccessToken;

      if (!booking?.bookingNumber) {
        throw new Error(
          "Booking number was not returned by the server."
        );
      }

      // Save guest token.
      localStorage.setItem(
        "nextgarage_guest_token",
        returnedGuestToken
      );

      // Save booking details for GuestHome and tracking.
      localStorage.setItem(
        "nextgarage_guest_booking",
        JSON.stringify({
          bookingNumber: booking.bookingNumber,
          guestAccessToken: returnedGuestToken,
          customerName:
            booking.customerName ||
            bookingForm.customerName.trim(),
          customerPhone: bookingForm.customerPhone.trim()
        })
      );

      setBookingSuccess(booking.bookingNumber);

      setSelectedProvider(null);
      setSelectedService(null);
    } catch (error) {
      console.error("Booking submission error:", error);

      setBookingError(
        error.response?.data?.message ||
          error.message ||
          t.bookingError
      );
    } finally {
      setBookingLoading(false);
    }
  };

  // =====================================
  // PAGE
  // =====================================

  return (
    <DashboardLayout
      role="customer"
      pageTitle={t.title}
    >
      <div className="customer-request-page">

        {/* PAGE HEADING */}

        <section className="customer-request-heading">
          <div>
            <span className="customer-request-eyebrow">
              NEXTGARAGE LK
            </span>

            <h1>{t.title}</h1>
            <p>{t.subtitle}</p>
          </div>

          <div className="customer-request-heading-icon">
            <Search size={30} />
          </div>
        </section>

        {/* LOCATION */}

        <section className="customer-request-location">
          <div className="customer-request-location-info">
            <div className="customer-request-location-icon">
              <MapPinned size={24} />
            </div>

            <div>
              <h3>{t.location}</h3>

              <p>
                {locationLoading
                  ? t.detecting
                  : locationName || t.locationPlaceholder}
              </p>

              {locationError && (
                <span className="customer-request-error">
                  <AlertCircle size={14} />
                  {locationError}
                </span>
              )}

              {location && (
                <span className="customer-request-location-success">
                  <CheckCircle size={14} />
                  {location.latitude.toFixed(5)},{" "}
                  {location.longitude.toFixed(5)}
                </span>
              )}
            </div>
          </div>

          <button
            className="customer-request-detect-btn"
            type="button"
            onClick={detectLocation}
            disabled={locationLoading}
          >
            {locationLoading ? (
              <LoaderCircle
                className="customer-request-spin"
                size={17}
              />
            ) : (
              <Navigation size={17} />
            )}

            {locationLoading ? t.detecting : t.detect}
          </button>
        </section>

        {/* SEARCH AND SORT */}

        <section className="customer-request-toolbar">
          <div className="customer-request-search">
            <Search size={19} />

            <input
              type="text"
              placeholder={t.search}
              value={searchTerm}
              onChange={(event) =>
                setSearchTerm(event.target.value)
              }
            />
          </div>

          <div className="customer-request-sort">
            <ArrowUpDown size={18} />

            <select
              value={sort}
              onChange={(event) =>
                setSort(event.target.value)
              }
            >
              <option value="nearest">{t.nearest}</option>
              <option value="topRated">{t.topRated}</option>
              <option value="az">{t.az}</option>
            </select>
          </div>
        </section>

        {/* PROVIDER LIST */}

        <section className="customer-request-results">
          <div className="customer-request-results-heading">
            <div>
              <h2>{t.providers}</h2>

              <p>
                {filteredProviders.length}{" "}
                {isSinhala
                  ? "දෙනෙකු හමු විය"
                  : "providers found"}
              </p>
            </div>

            <button
              type="button"
              className="customer-request-refresh"
              onClick={fetchProviders}
              disabled={!location || providersLoading}
            >
              <RefreshCw size={17} />
              {t.retry}
            </button>
          </div>

          {!location && !locationLoading && (
            <div className="customer-request-empty">
              <MapPin size={38} />

              <h3>{t.detectFirst}</h3>

              <button
                onClick={detectLocation}
                type="button"
              >
                {t.detect}
              </button>
            </div>
          )}

          {providersLoading && (
            <div className="customer-request-loading">
              <LoaderCircle
                size={35}
                className="customer-request-spin"
              />

              <p>{t.loading}</p>
            </div>
          )}

          {providersError && !providersLoading && (
            <div className="customer-request-empty error">
              <AlertCircle size={35} />

              <h3>{providersError}</h3>

              <button
                onClick={fetchProviders}
                type="button"
              >
                {t.tryAgain}
              </button>
            </div>
          )}

          {!providersLoading &&
            !providersError &&
            location &&
            filteredProviders.length === 0 && (
              <div className="customer-request-empty">
                <Search size={38} />

                <h3>{t.noProviders}</h3>
              </div>
            )}

          {!providersLoading &&
            !providersError &&
            filteredProviders.length > 0 && (
              <div className="customer-provider-grid">
                {filteredProviders.map((provider) => {
                  const providerName =
                    provider.businessName ||
                    provider.name ||
                    "Garage";

                  const imageUrl = getImageUrl(
                    provider.profileImage
                  );

                  return (
                    <article
                      className="customer-provider-card"
                      key={provider._id}
                    >
                      <div className="customer-provider-image">
                        {imageUrl ? (
                          <img
                            src={imageUrl}
                            alt={providerName}
                            onError={(event) => {
                              event.currentTarget.style.display =
                                "none";
                            }}
                          />
                        ) : (
                          <div className="customer-provider-image-placeholder">
                            <Wrench size={42} />
                          </div>
                        )}

                        {provider.distanceKm != null && (
                          <span className="customer-provider-distance">
                            <MapPin size={13} />
                            {Number(
                              provider.distanceKm
                            ).toFixed(1)}{" "}
                            {t.km}
                          </span>
                        )}
                      </div>

                      <div className="customer-provider-content">
                        <div className="customer-provider-title-row">
                          <h3>{providerName}</h3>

                          <div className="customer-provider-rating">
                            <Star
                              size={15}
                              fill="currentColor"
                            />

                            <strong>
                              {Number(
                                provider.averageRating || 0
                              ).toFixed(1)}
                            </strong>
                          </div>
                        </div>

                        <span className="customer-provider-reviews">
                          ({provider.totalReviews || 0}{" "}
                          {t.reviews})
                        </span>

                        <p className="customer-provider-address">
                          <MapPin size={15} />

                          {provider.businessAddress ||
                            "Address unavailable"}
                        </p>

                        <p className="customer-provider-description">
                          {provider.businessDescription ||
                            t.noDescription}
                        </p>

                        {provider.vehicleTypes?.length > 0 && (
                          <div className="customer-provider-vehicle-types">
                            <strong>
                              <Car size={15} />
                              {t.vehicleTypes}
                            </strong>

                            <div>
                              {provider.vehicleTypes.map(
                                (vehicle, index) => (
                                  <span
                                    key={`${vehicle}-${index}`}
                                  >
                                    {vehicle}
                                  </span>
                                )
                              )}
                            </div>
                          </div>
                        )}

                        <div className="customer-provider-services">
                          <h4>
                            <Wrench size={16} />
                            {t.services}
                          </h4>

                          {provider.services?.length > 0 ? (
                            provider.services.map((service) => (
                              <div
                                className="customer-provider-service"
                                key={service._id}
                              >
                                <div>
                                  <strong>
                                    {service.serviceName ||
                                      service.category}
                                  </strong>

                                  <span>
                                    {formatPrice(service)}
                                  </span>
                                </div>

                                <button
                                  type="button"
                                  onClick={() =>
                                    handleBookService(
                                      provider,
                                      service
                                    )
                                  }
                                >
                                  <CalendarCheck size={15} />
                                  {t.book}
                                </button>
                              </div>
                            ))
                          ) : (
                            <p className="customer-provider-no-services">
                              {t.noServices}
                            </p>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
        </section>

        {/* BOOKING FORM */}

        {selectedProvider && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 10000,
              background: "rgba(1, 0, 56, 0.65)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "18px",
              overflowY: "auto"
            }}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                closeBookingForm();
              }
            }}
          >
            <div
              style={{
                width: "100%",
                maxWidth: "540px",
                maxHeight: "90vh",
                overflowY: "auto",
                background: "#FFFFFF",
                borderRadius: "18px",
                padding: "25px",
                boxShadow: "0 20px 60px rgba(0,0,0,0.25)"
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "12px",
                  marginBottom: "20px"
                }}
              >
                <div>
                  <h2
                    style={{
                      color: "#010038",
                      margin: "0 0 6px"
                    }}
                  >
                    {t.bookingTitle}
                  </h2>

                  <p
                    style={{
                      color: "#64748B",
                      margin: 0
                    }}
                  >
                    {selectedProvider.businessName ||
                      selectedProvider.name}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={closeBookingForm}
                  disabled={bookingLoading}
                  style={{
                    border: 0,
                    background: "#EEF0FF",
                    color: "#010038",
                    borderRadius: "10px",
                    padding: "9px",
                    cursor: "pointer"
                  }}
                >
                  <X size={21} />
                </button>
              </div>

              {selectedService && (
                <div
                  style={{
                    background: "#F1FAD9",
                    borderRadius: "10px",
                    padding: "12px",
                    marginBottom: "18px",
                    color: "#010038"
                  }}
                >
                  <strong>
                    {selectedService.serviceName ||
                      selectedService.category}
                  </strong>

                  <p
                    style={{
                      margin: "5px 0 0",
                      fontSize: "13px"
                    }}
                  >
                    {formatPrice(selectedService)}
                  </p>
                </div>
              )}

              <form
                onSubmit={handleBookingSubmit}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "14px"
                }}
              >
                <label style={{ display: "grid", gap: "6px" }}>
                  <span>
                    <User size={15} /> {t.name} *
                  </span>

                  <input
                    name="customerName"
                    value={bookingForm.customerName}
                    onChange={handleBookingChange}
                    maxLength={100}
                    required
                    style={inputStyle}
                  />
                </label>

                <label style={{ display: "grid", gap: "6px" }}>
                  <span>
                    <Phone size={15} /> {t.phone} *
                  </span>

                  <input
                    name="customerPhone"
                    type="tel"
                    value={bookingForm.customerPhone}
                    onChange={handleBookingChange}
                    maxLength={20}
                    required
                    style={inputStyle}
                  />
                </label>

                <label style={{ display: "grid", gap: "6px" }}>
                  <span>
                    <Car size={15} /> {t.vehicleType} *
                  </span>

                  <select
                    name="vehicleType"
                    value={bookingForm.vehicleType}
                    onChange={handleBookingChange}
                    required
                    style={inputStyle}
                  >
                    <option value="">
                      {t.selectVehicle}
                    </option>

                    <option value="Car">Car</option>
                    <option value="Motorcycle">Motorcycle</option>
                    <option value="Van">Van</option>
                    <option value="Three Wheeler">
                      Three Wheeler
                    </option>
                    <option value="SUV">SUV</option>
                    <option value="Lorry">Lorry</option>
                    <option value="Other">Other</option>
                  </select>
                </label>

                <label style={{ display: "grid", gap: "6px" }}>
                  <span>{t.vehicleNumber}</span>

                  <input
                    name="vehicleNumber"
                    value={bookingForm.vehicleNumber}
                    onChange={handleBookingChange}
                    maxLength={30}
                    style={inputStyle}
                  />
                </label>

                <label style={{ display: "grid", gap: "6px" }}>
                  <span>
                    <FileText size={15} /> {t.issue} *
                  </span>

                  <textarea
                    name="issueDescription"
                    value={bookingForm.issueDescription}
                    onChange={handleBookingChange}
                    maxLength={1000}
                    rows={4}
                    required
                    style={{
                      ...inputStyle,
                      resize: "vertical"
                    }}
                  />
                </label>

                <div
                  style={{
                    padding: "11px",
                    borderRadius: "9px",
                    background: "#EEF0FF",
                    color: "#010038",
                    fontSize: "13px"
                  }}
                >
                  <MapPin size={15} />{" "}
                  {locationName || t.locationPlaceholder}
                </div>

                {bookingError && (
                  <div
                    style={{
                      padding: "11px",
                      borderRadius: "9px",
                      background: "#FEE2E2",
                      color: "#B91C1C",
                      fontSize: "13px"
                    }}
                  >
                    <AlertCircle size={15} /> {bookingError}
                  </div>
                )}

                <div
                  style={{
                    display: "flex",
                    gap: "10px",
                    justifyContent: "flex-end",
                    flexWrap: "wrap",
                    marginTop: "5px"
                  }}
                >
                  <button
                    type="button"
                    onClick={closeBookingForm}
                    disabled={bookingLoading}
                    style={secondaryButtonStyle}
                  >
                    {t.cancel}
                  </button>

                  <button
                    type="submit"
                    disabled={bookingLoading}
                    style={primaryButtonStyle}
                  >
                    {bookingLoading ? (
                      <LoaderCircle size={17} />
                    ) : (
                      <Send size={17} />
                    )}

                    {bookingLoading
                      ? t.submitting
                      : t.submit}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* BOOKING SUCCESS */}

        {bookingSuccess && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 10001,
              background: "rgba(1,0,56,0.65)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "20px"
            }}
          >
            <div
              style={{
                background: "#FFFFFF",
                width: "100%",
                maxWidth: "420px",
                borderRadius: "18px",
                padding: "30px",
                textAlign: "center"
              }}
            >
              <CheckCircle
                size={52}
                color="#15803D"
                style={{ marginBottom: "12px" }}
              />

              <h3 style={{ color: "#010038" }}>
                {t.success}
              </h3>

              <p>
                {t.bookingNumber}:{" "}
                <strong>{bookingSuccess}</strong>
              </p>

              <button
                type="button"
                onClick={() => setBookingSuccess("")}
                style={primaryButtonStyle}
              >
                {t.close}
              </button>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

// =====================================
// STYLES
// =====================================

const inputStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "12px 13px",
  border: "1px solid #D6D9E8",
  borderRadius: "9px",
  outline: "none",
  fontSize: "14px",
  color: "#292524",
  background: "#FFFFFF"
};

const primaryButtonStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "8px",
  border: 0,
  borderRadius: "9px",
  padding: "12px 17px",
  background: "#010038",
  color: "#FFFFFF",
  fontWeight: 600,
  cursor: "pointer"
};

const secondaryButtonStyle = {
  border: "1px solid #D6D9E8",
  borderRadius: "9px",
  padding: "12px 17px",
  background: "#FFFFFF",
  color: "#010038",
  fontWeight: 600,
  cursor: "pointer"
};

export default CustomerRequestProvider;
