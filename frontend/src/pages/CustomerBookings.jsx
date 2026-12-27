import {
  useCallback,
  useEffect,
  useRef,
  useState
} from "react";

import axios from "axios";
import { io } from "socket.io-client";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

import {
  CalendarDays,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  RefreshCw,
  Car,
  MapPin,
  Wrench,
  FileText,
  Phone,
  ClipboardList,
  Navigation,
  User,
  EyeOff,
  Download
} from "lucide-react";
import DashboardLayout from "../components/dashboard/DashboardLayout";
import "./CustomerBookings.css";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");

const SOCKET_URL = API_URL.replace(/\/api$/, "");
// =====================================
// STORAGE HELPERS
// =====================================

const getToken = () =>
  localStorage.getItem("nextgarage_token") ||
  sessionStorage.getItem("nextgarage_token");

const getStoredAccount = () => {
  try {
    const account =
      localStorage.getItem("nextgarage_account") ||
      sessionStorage.getItem("nextgarage_account");

    return account ? JSON.parse(account) : null;
  } catch (error) {
    console.error("Customer account loading error:", error);
    return null;
  }
};

const getCustomerPhone = () => {
  const account = getStoredAccount();

  return String(
    localStorage.getItem("nextgarage_customer_phone") ||
    sessionStorage.getItem("nextgarage_customer_phone") ||
    account?.phone ||
    account?.phoneNumber ||
    account?.customerPhone ||
    ""
  ).trim();
};

// =====================================
// GENERAL HELPERS
// =====================================

const normalizeStatus = (status) =>
  String(status || "pending")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

const extractBookings = (data) => {
  if (Array.isArray(data)) return data;

  return [
    data?.bookings,
    data?.data?.bookings,
    data?.data,
    data?.results
  ].find(Array.isArray) || [];
};

const getCoordinates = (value) => {
  if (!value) return null;

  let rawLatitude;
  let rawLongitude;

  if (
    Array.isArray(value.coordinates) &&
    value.coordinates.length >= 2
  ) {
    rawLongitude = value.coordinates[0];
    rawLatitude = value.coordinates[1];
  } else {
    rawLatitude = value.latitude ?? value.lat;
    rawLongitude =
      value.longitude ?? value.lng ?? value.long;
  }

  const validInput = (input) =>
    (typeof input === "number" ||
      typeof input === "string") &&
    String(input).trim() !== "";

  if (
    !validInput(rawLatitude) ||
    !validInput(rawLongitude)
  ) {
    return null;
  }

  const latitude = Number(rawLatitude);
  const longitude = Number(rawLongitude);

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    Math.abs(latitude) > 90 ||
    Math.abs(longitude) > 180
  ) {
    return null;
  }

  return { latitude, longitude };
};

const getTrackingResponse = (data) =>
  data?.tracking || {};

const formatTrackingTime = (date, isSinhala) => {
  const unavailable = isSinhala
    ? "තවම නැත"
    : "Not available";

  if (!date) return unavailable;

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return unavailable;
  }

  return parsed.toLocaleString(
    isSinhala ? "si-LK" : "en-GB",
    {
      dateStyle: "medium",
      timeStyle: "short"
    }
  );
};

// =====================================
// LEAFLET MARKER ICONS
// =====================================

const createCustomerIcon = () =>
  L.divIcon({
    className: "",
    html: `
      <div style="
        width:34px;
        height:34px;
        display:flex;
        align-items:center;
        justify-content:center;
        background:#010038;
        border:3px solid white;
        border-radius:50%;
        color:white;
        font-size:20px;
        box-shadow:0 3px 10px rgba(0,0,0,.3);
      ">⌂</div>
    `,
    iconSize: [34, 34],
    iconAnchor: [17, 17]
  });

const createEmployeeIcon = () =>
  L.divIcon({
    className: "",
    html: `
      <div style="
        width:38px;
        height:38px;
        display:flex;
        align-items:center;
        justify-content:center;
        background:#A3E635;
        border:3px solid white;
        border-radius:50%;
        color:#010038;
        font-size:18px;
        box-shadow:0 3px 12px rgba(0,0,0,.3);
      ">🚗</div>
    `,
    iconSize: [38, 38],
    iconAnchor: [19, 19]
  });

// =====================================
// TRACKING MAP COMPONENT
// =====================================

function BookingTrackingMap({
  tracking,
  customerLocation,
  isSinhala
}) {
  const mapElementRef = useRef(null);
  const mapRef = useRef(null);

  const employeeMarkerRef = useRef(null);
  const customerMarkerRef = useRef(null);

  const [mapError, setMapError] = useState(false);

  const employeePosition = getCoordinates(
    tracking?.location
  );

  const customerPosition = getCoordinates(
    customerLocation
  );

  const hasLocation = Boolean(
    employeePosition || customerPosition
  );

  const customerLatitude = customerPosition?.latitude;
  const customerLongitude = customerPosition?.longitude;

  const employeeLatitude = employeePosition?.latitude;
  const employeeLongitude = employeePosition?.longitude;

  // Initialize the map only when a valid position exists.
  useEffect(() => {
    if (
      !hasLocation ||
      !mapElementRef.current ||
      mapRef.current
    ) {
      return;
    }

    const latitude =
      customerLatitude ?? employeeLatitude;

    const longitude =
      customerLongitude ?? employeeLongitude;

    let map;

    try {
      map = L.map(mapElementRef.current, {
        zoomControl: true,
        scrollWheelZoom: true
      }).setView([latitude, longitude], 15);

      mapRef.current = map;

      L.tileLayer(
        "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
          maxZoom: 19
        }
      ).addTo(map);

    } catch (error) {
      console.error("Tracking map initialization error:", error);

      if (map) map.remove();

      mapRef.current = null;
      setMapError(true);
    }

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }

      employeeMarkerRef.current = null;
      customerMarkerRef.current = null;
    };

    // Coordinates are updated separately below.
    // Do not recreate the map for each GPS update.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasLocation]);

  // Create or update the customer marker.
  useEffect(() => {
    const map = mapRef.current;

    if (
      !map ||
      customerLatitude == null ||
      customerLongitude == null
    ) {
      return;
    }

    const position = [
      customerLatitude,
      customerLongitude
    ];

    if (customerMarkerRef.current) {
      customerMarkerRef.current.setLatLng(position);
    } else {
      customerMarkerRef.current = L.marker(position, {
        icon: createCustomerIcon()
      })
        .addTo(map)
        .bindPopup(
          isSinhala
            ? "ඔබගේ ස්ථානය"
            : "Customer Location"
        );
    }
  }, [
    hasLocation,
    customerLatitude,
    customerLongitude,
    isSinhala
  ]);

  // Create the employee marker on the first GPS update.
  // Move the existing marker on subsequent updates.
  useEffect(() => {
    const map = mapRef.current;

    if (
      !map ||
      employeeLatitude == null ||
      employeeLongitude == null
    ) {
      return;
    }

    const position = [
      employeeLatitude,
      employeeLongitude
    ];

    if (employeeMarkerRef.current) {
      employeeMarkerRef.current.setLatLng(position);
    } else {
      employeeMarkerRef.current = L.marker(position, {
        icon: createEmployeeIcon()
      })
        .addTo(map)
        .bindPopup(
          isSinhala
            ? "සේවකයාගේ ස්ථානය"
            : "Employee Location"
        );
    }

    map.panTo(position, {
      animate: true,
      duration: 0.5
    });
  }, [
    hasLocation,
    employeeLatitude,
    employeeLongitude,
    isSinhala
  ]);

  if (mapError) {
    return (
      <div className="customer-booking-tracking-message error">
        <AlertCircle size={18} />
        {isSinhala
          ? "සිතියම පූරණය කිරීමට නොහැකි විය."
          : "Unable to initialize the map."}
      </div>
    );
  }

  if (!hasLocation) {
    return (
      <div className="customer-booking-tracking-message">
        <MapPin size={18} />
        {isSinhala
          ? "GPS ස්ථානය ලැබෙන තෙක් රැඳී සිටින්න."
          : "Waiting for GPS location."}
      </div>
    );
  }

  return (
    <div
      ref={mapElementRef}
      className="customer-booking-tracking-map"
      style={{ minHeight: 320 }}
    />
  );
}


// =====================================
// BILL HELPERS
// =====================================

const API_ORIGIN = API_URL.replace(/\/api\/?$/, "");

// =====================================
// BILL HELPERS
// =====================================

const resolveAssetUrl = (filePath) => {
  if (!filePath) return "";

  if (/^https?:\/\//i.test(filePath)) {
    return filePath;
  }

  return `${API_ORIGIN}${filePath.startsWith("/") ? "" : "/"}${filePath}`;
};

const formatMoney = (amount) => {
  const value = Number(amount);

  if (!Number.isFinite(value)) return "0.00";

  return value.toLocaleString("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
};

// =====================================
// CUSTOMER FINAL BILL COMPONENT
// =====================================

function CustomerBookingBill({
  booking,
  isSinhala,
  onUpdated
}) {
  const [showBill, setShowBill] = useState(true);
  const [showDispute, setShowDispute] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [showReceipt, setShowReceipt] = useState(false);

  const [disputeReason, setDisputeReason] = useState("");
  const [processing, setProcessing] = useState(false);

  const [alertState, setAlertState] = useState({
    open: false,
    type: "info",
    title: "",
    message: ""
  });

  const status = normalizeStatus(booking.status);
  const billing = booking.billing || {};

  const canConfirm = status === "awaiting_price_confirmation";
  const canDispute = status === "awaiting_price_confirmation";
  const isDisputed = status === "price_disputed";
  const isCompleted = status === "completed";

  const hasBill =
    billing.total !== undefined &&
    billing.total !== null;

  const receiptUrl = resolveAssetUrl(billing.billImageUrl);

  const isPdfReceipt = /\.pdf($|\?)/i.test(
    billing.billImageUrl || ""
  );

  const showAlert = (type, title, message) => {
    setAlertState({
      open: true,
      type,
      title,
      message
    });
  };

  const closeAlert = () => {
    setAlertState((previous) => ({
      ...previous,
      open: false
    }));
  };

  // =====================================
  // DOWNLOAD RECEIPT
  // =====================================

  const handleDownloadReceipt = async () => {
    if (!receiptUrl || processing) return;

    try {
      const response = await fetch(receiptUrl);

      if (!response.ok) {
        throw new Error("Unable to download receipt.");
      }

      const blob = await response.blob();
      const objectUrl = window.URL.createObjectURL(blob);

      const contentType = blob.type || "";
      let extension = "jpg";

      if (
        isPdfReceipt ||
        contentType.includes("pdf")
      ) {
        extension = "pdf";
      } else if (contentType.includes("png")) {
        extension = "png";
      } else if (contentType.includes("webp")) {
        extension = "webp";
      } else if (contentType.includes("jpeg")) {
        extension = "jpg";
      }

      const link = document.createElement("a");

      link.href = objectUrl;
      link.download = `Receipt-${booking.bookingNumber || "booking"}.${extension}`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      // Revoke after the browser starts the download.
      window.setTimeout(() => {
        window.URL.revokeObjectURL(objectUrl);
      }, 1000);

    } catch (err) {
      console.error("Receipt download error:", err);

      showAlert(
        "error",
        isSinhala ? "බාගත කිරීම අසාර්ථකයි" : "Download Failed",
        isSinhala
          ? "රිසිට්පත බාගත කිරීමට නොහැකි විය."
          : "Unable to download the receipt. Please try again."
      );
    }
  };

  // =====================================
  // TRANSLATIONS
  // =====================================

  const t = {
    title: isSinhala ? "අවසාන සේවා බිල්පත" : "Final Service Bill",
    view: isSinhala ? "බිල්පත බලන්න" : "View Bill",
    hide: isSinhala ? "බිල්පත සඟවන්න" : "Hide Bill",

    distance: isSinhala ? "මාර්ග දුර" : "Road Distance",
    travel: isSinhala ? "ගමන් ගාස්තුව" : "Travel Fee",
    garage: isSinhala ? "ගරාජ් ගාස්තුව" : "Garage Fee",
    discount: isSinhala ? "වට්ටම" : "Discount",
    subtotal: isSinhala ? "උප එකතුව" : "Subtotal",
    total: isSinhala ? "මුළු මුදල" : "Total Amount",

    receipt: isSinhala ? "ගෙවීම් රිසිට්පත" : "Payment Receipt",
    viewReceipt: isSinhala ? "රිසිට්පත බලන්න" : "View Receipt",
    closeReceipt: isSinhala ? "රිසිට්පත වසන්න" : "Close Receipt",
    download: isSinhala ? "බාගත කරන්න" : "Download",

    paymentMethod: isSinhala ? "ගෙවීම් ක්‍රමය" : "Payment Method",
    cash: isSinhala ? "මුදල්" : "Cash",
    card: isSinhala ? "කාඩ්පත" : "Card",
    bank_transfer: isSinhala ? "බැංකු හුවමාරුව" : "Bank Transfer",
    other: isSinhala ? "වෙනත්" : "Other",

    confirm: isSinhala ? "බිල්පත තහවුරු කරන්න" : "Confirm Bill",
    dispute: isSinhala ? "බිල්පත පිළිබඳ ගැටලුවක්" : "Dispute Bill",

    confirmQuestion: isSinhala
      ? "ඔබ මෙම අවසාන බිල්පත තහවුරු කරනවාද?"
      : "Are you sure you want to confirm this final bill?",

    disputeTitle: isSinhala
      ? "බිල්පත පිළිබඳ ගැටලුව වාර්තා කරන්න"
      : "Report a Bill Dispute",

    disputePlaceholder: isSinhala
      ? "බිල්පත පිළිබඳ ඔබගේ ගැටලුව සඳහන් කරන්න..."
      : "Explain why you are disputing this bill...",

    submitDispute: isSinhala
      ? "ගැටලුව යොමු කරන්න"
      : "Submit Dispute",

    cancel: isSinhala ? "අවලංගු කරන්න" : "Cancel",

    disputedMessage: isSinhala
      ? "ඔබ බිල්පත පිළිබඳ ගැටලුවක් ඉදිරිපත් කර ඇත. සේවා සපයන්නා සංශෝධිත බිල්පතක් ඉදිරිපත් කරන තෙක් රැඳී සිටින්න."
      : "You have disputed this bill. Please wait for the provider to submit a revised bill.",

    completedMessage: isSinhala
      ? "ඔබ බිල්පත තහවුරු කර ඇත. වෙන්කිරීම සාර්ථකව සම්පූර්ණ කර ඇත."
      : "You confirmed this bill. Your booking has been completed.",

    awaitingMessage: isSinhala
      ? "බිල්පත පරීක්ෂා කර තහවුරු කරන්න."
      : "Please review your bill and confirm it.",

    noReceipt: isSinhala
      ? "රිසිට්පතක් ලබා දී නොමැත."
      : "No receipt uploaded.",

    invalidReason: isSinhala
      ? "කරුණාකර ගැටලුව සඳහන් කරන්න."
      : "Please enter a dispute reason.",

    confirmFailed: isSinhala
      ? "බිල්පත තහවුරු කිරීමට නොහැකි විය."
      : "Unable to confirm the bill.",

    disputeFailed: isSinhala
      ? "ගැටලුව යොමු කිරීමට නොහැකි විය."
      : "Unable to submit dispute.",

    confirmSuccess: isSinhala
      ? "බිල්පත සාර්ථකව තහවුරු කරන ලදී."
      : "Bill confirmed successfully.",

    disputeSuccess: isSinhala
      ? "ගැටලුව සාර්ථකව යොමු කරන ලදී."
      : "Dispute submitted successfully.",

    confirmNote: isSinhala
      ? "තහවුරු කිරීමෙන් පසුව පමණක් වෙන්කිරීම සම්පූර්ණ වේ."
      : "Your booking will only be completed after confirmation."
  };

  // =====================================
  // CONFIRM FINAL BILL
  // =====================================

  const handleConfirm = async () => {
    if (processing || !canConfirm) return;

    const token = getToken();
    const customerPhone = getCustomerPhone();

    if (!token || !customerPhone) {
      showAlert(
        "error",
        isSinhala ? "දෝෂයක්" : "Error",
        t.confirmFailed
      );
      return;
    }

    try {
      setProcessing(true);

      const response = await axios.patch(
        `${API_URL}/customer/bookings/confirm-price`,
        {
          bookingNumber: booking.bookingNumber
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "x-customer-phone": customerPhone
          }
        }
      );

      setShowConfirm(false);

      showAlert(
        "success",
        isSinhala ? "සාර්ථකයි" : "Success",
        response.data?.message || t.confirmSuccess
      );

      await onUpdated?.();

    } catch (err) {
      console.error("Confirm bill error:", err);

      showAlert(
        "error",
        isSinhala ? "තහවුරු කිරීම අසාර්ථකයි" : "Confirmation Failed",
        err.response?.data?.message || t.confirmFailed
      );

    } finally {
      setProcessing(false);
    }
  };

  // =====================================
  // DISPUTE FINAL BILL
  // =====================================

  const handleDispute = async (event) => {
    event.preventDefault();

    if (processing || !canDispute) return;

    const reason = disputeReason.trim();

    if (!reason) {
      showAlert(
        "warning",
        isSinhala ? "අවශ්‍ය තොරතුරු" : "Required Information",
        t.invalidReason
      );
      return;
    }

    if (reason.length > 500) {
      showAlert(
        "warning",
        isSinhala ? "අක්ෂර සීමාව ඉක්මවා ඇත" : "Character Limit",
        isSinhala
          ? "ගැටලුව අක්ෂර 500 ඉක්මවිය නොහැක."
          : "Dispute reason cannot exceed 500 characters."
      );
      return;
    }

    const token = getToken();
    const customerPhone = getCustomerPhone();

    if (!token || !customerPhone) {
      showAlert(
        "error",
        isSinhala ? "දෝෂයක්" : "Error",
        t.disputeFailed
      );
      return;
    }

    try {
      setProcessing(true);

      const response = await axios.patch(
        `${API_URL}/customer/bookings/dispute-price`,
        {
          bookingNumber: booking.bookingNumber,
          reason
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "x-customer-phone": customerPhone
          }
        }
      );

      setShowDispute(false);
      setDisputeReason("");

      showAlert(
        "success",
        isSinhala ? "සාර්ථකයි" : "Success",
        response.data?.message || t.disputeSuccess
      );

      await onUpdated?.();

    } catch (err) {
      console.error("Dispute bill error:", err);

      showAlert(
        "error",
        isSinhala ? "ගැටලුව යොමු කිරීම අසාර්ථකයි" : "Dispute Failed",
        err.response?.data?.message || t.disputeFailed
      );

    } finally {
      setProcessing(false);
    }
  };

  // =====================================
  // PAYMENT METHOD
  // =====================================

  const paymentMethod = billing.paymentMethod || "";

  const paymentMethodLabel = {
    cash: t.cash,
    card: t.card,
    bank_transfer: t.bank_transfer,
    other: billing.paymentMethodOther || t.other
  }[paymentMethod] || paymentMethod || "-";

  if (!hasBill) {
    return null;
  }

  // =====================================
  // RENDER
  // =====================================

  return (
    <div className="customer-booking-bill">

      {/* BILL HEADER */}
      <button
        type="button"
        className="customer-booking-bill-toggle"
        onClick={() => setShowBill((previous) => !previous)}
      >
        <span>
          <FileText size={19} />
          {t.title}
        </span>

        <span>
          {showBill ? t.hide : t.view}
        </span>
      </button>

      {showBill && (
        <div className="customer-booking-bill-content">

          {/* BILL ITEMS */}
          <div className="customer-booking-bill-items">

            <div className="customer-booking-bill-row">
              <span>{t.distance}</span>
              <strong>
                {Number(billing.distanceKm || 0).toFixed(2)} km
              </strong>
            </div>

            <div className="customer-booking-bill-row">
              <span>{t.travel}</span>
              <strong>Rs. {formatMoney(billing.travelFee)}</strong>
            </div>

            <div className="customer-booking-bill-row">
              <span>{t.garage}</span>
              <strong>Rs. {formatMoney(billing.garageFee)}</strong>
            </div>

            <div className="customer-booking-bill-row">
              <span>{t.discount}</span>
              <strong className="customer-booking-bill-discount">
                - Rs. {formatMoney(billing.discount)}
              </strong>
            </div>

            <div className="customer-booking-bill-row">
              <span>{t.subtotal}</span>
              <strong>Rs. {formatMoney(billing.subtotal)}</strong>
            </div>

            <div className="customer-booking-bill-total">
              <span>{t.total}</span>
              <strong>
                Rs. {formatMoney(billing.total ?? booking.finalPrice)}
              </strong>
            </div>

            <div className="customer-booking-bill-row">
              <span>{t.paymentMethod}</span>
              <strong>{paymentMethodLabel}</strong>
            </div>

          </div>

          {/* RECEIPT */}
          <div className="customer-booking-receipt">

            <div className="customer-booking-receipt-title">
              <FileText size={19} />
              <strong>{t.receipt}</strong>
            </div>

            {receiptUrl ? (
              <>
                <div className="customer-booking-receipt-actions">

                  <button
                    type="button"
                    className="customer-booking-receipt-btn"
                    onClick={() => setShowReceipt((previous) => !previous)}
                  >
                    <FileText size={16} />
                    {showReceipt ? t.closeReceipt : t.viewReceipt}
                  </button>

                  <button
                    type="button"
                    className="customer-booking-receipt-btn secondary"
                    onClick={handleDownloadReceipt}
                  >
                    <Download size={16} />
                    {t.download}
                  </button>

                </div>

                {showReceipt && (
                  <div className="customer-booking-receipt-preview">

                    {isPdfReceipt ? (
                      <iframe
                        src={receiptUrl}
                        title="Payment Receipt"
                        className="customer-booking-receipt-frame"
                      />
                    ) : (
                      <img
                        src={receiptUrl}
                        alt="Payment Receipt"
                        className="customer-booking-receipt-image"
                        onError={() => {
                          showAlert(
                            "error",
                            isSinhala ? "රිසිට්පත පූරණය නොවීය" : "Receipt Error",
                            isSinhala
                              ? "රිසිට්පත සොයාගත නොහැක. නැවත උත්සාහ කරන්න."
                              : "Unable to load receipt. Please try again."
                          );
                        }}
                      />
                    )}

                  </div>
                )}
              </>
            ) : (
              <p>{t.noReceipt}</p>
            )}

          </div>

          {/* STATUS MESSAGES */}
          {isCompleted && (
            <div className="customer-booking-bill-message success">
              <CheckCircle2 size={18} />
              {t.completedMessage}
            </div>
          )}

          {isDisputed && (
            <div className="customer-booking-bill-message warning">
              <AlertCircle size={18} />

              <div>
                <strong>{t.disputedMessage}</strong>

                {booking.priceDisputeReason && (
                  <p>{booking.priceDisputeReason}</p>
                )}
              </div>
            </div>
          )}

          {canConfirm && (
            <div className="customer-booking-bill-message info">
              <AlertCircle size={18} />
              {t.awaitingMessage}
            </div>
          )}

          {/* CUSTOMER ACTIONS */}
          {canConfirm && (
            <>
              <p className="customer-booking-bill-note">
                {t.confirmNote}
              </p>

              <div className="customer-booking-bill-buttons">

                <button
                  type="button"
                  className="customer-booking-confirm-btn"
                  onClick={() => setShowConfirm(true)}
                  disabled={processing}
                >
                  <CheckCircle2 size={17} />
                  {processing ? "Processing..." : t.confirm}
                </button>

                <button
                  type="button"
                  className="customer-booking-dispute-btn"
                  onClick={() => setShowDispute(true)}
                  disabled={processing}
                >
                  <AlertCircle size={17} />
                  {t.dispute}
                </button>

              </div>
            </>
          )}

          {/* DISPUTE FORM MODAL */}
          {showDispute && (
            <div className="customer-booking-dispute-overlay">
              <form
                className="customer-booking-alert-modal"
                onSubmit={handleDispute}
              >
                <div className="customer-booking-alert-icon warning">
                  <AlertCircle size={28} />
                </div>

                <h3>{t.disputeTitle}</h3>

                <textarea
                  value={disputeReason}
                  onChange={(event) => setDisputeReason(event.target.value)}
                  placeholder={t.disputePlaceholder}
                  maxLength={500}
                  rows={5}
                  required
                />

                <div className="customer-booking-dispute-actions">

                  <button
                    type="button"
                    onClick={() => {
                      setShowDispute(false);
                      setDisputeReason("");
                    }}
                    disabled={processing}
                  >
                    {t.cancel}
                  </button>

                  <button
                    type="submit"
                    disabled={processing}
                  >
                    {processing ? "Processing..." : t.submitDispute}
                  </button>

                </div>
              </form>
            </div>
          )}

          {/* CONFIRM BILL MODAL */}
          {showConfirm && (
            <div className="customer-booking-dispute-overlay">
              <div className="customer-booking-alert-modal">

                <div className="customer-booking-alert-icon info">
                  <AlertCircle size={28} />
                </div>

                <h3>
                  {isSinhala ? "බිල්පත තහවුරු කරන්නද?" : "Confirm Final Bill?"}
                </h3>

                <p>{t.confirmQuestion}</p>

                <div className="customer-booking-dispute-actions">

                  <button
                    type="button"
                    onClick={() => setShowConfirm(false)}
                    disabled={processing}
                  >
                    {t.cancel}
                  </button>

                  <button
                    type="button"
                    onClick={handleConfirm}
                    disabled={processing}
                  >
                    {processing ? "Processing..." : t.confirm}
                  </button>

                </div>
              </div>
            </div>
          )}

          {/* REACT ALERT MODAL */}
          {alertState.open && (
            <div className="customer-booking-dispute-overlay">
              <div className="customer-booking-alert-modal">

                <div className={`customer-booking-alert-icon ${alertState.type}`}>
                  {alertState.type === "success" ? (
                    <CheckCircle2 size={29} />
                  ) : alertState.type === "warning" ? (
                    <AlertCircle size={29} />
                  ) : (
                    <XCircle size={29} />
                  )}
                </div>

                <h3>{alertState.title}</h3>

                <p>{alertState.message}</p>

                <button
                  type="button"
                  className="customer-booking-alert-ok"
                  onClick={closeAlert}
                >
                  OK
                </button>

              </div>
            </div>
          )}

        </div>
      )}

    </div>
  );
}

// =====================================
// TRACKING PANEL
// =====================================

function BookingTrackingPanel({
  booking,
  isSinhala,
  customerPhone
}) {
  const [tracking, setTracking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [socketConnected, setSocketConnected] =
    useState(false);

  const socketRef = useRef(null);

  const bookingNumber = booking.bookingNumber;

  const t = {
    employee: isSinhala
      ? "පැමිණෙන සේවකයා"
      : "Assigned Employee",

    employeeName: isSinhala
      ? "සේවක නම"
      : "Employee Name",

    employeePhone: isSinhala
      ? "සේවක දුරකථනය"
      : "Employee Contact",

    tracking: isSinhala
      ? "සජීවී ස්ථාන නිරීක්ෂණය"
      : "Live Location Tracking",

    live: isSinhala ? "සජීවී" : "LIVE",

    offline: isSinhala
      ? "සම්බන්ධ වී නැත"
      : "Disconnected",

    stopped: isSinhala
      ? "නිරීක්ෂණය නතර කර ඇත"
      : "Tracking stopped",

    loading: isSinhala
      ? "ස්ථානය ලබාගනිමින්..."
      : "Loading location...",

    failed: isSinhala
      ? "ස්ථාන තොරතුරු ලබාගත නොහැකි විය."
      : "Unable to load tracking information.",

    travelling: isSinhala
      ? "ගමන් කරමින්"
      : "Travelling",

    arrived: isSinhala
      ? "පැමිණ ඇත"
      : "Arrived",

    working: isSinhala
      ? "සේවය කරමින්"
      : "Working",

    finished: isSinhala
      ? "සේවය අවසන්"
      : "Finished",

    waiting: isSinhala
      ? "GPS ස්ථානය බලාපොරොත්තුවෙන්"
      : "Waiting for GPS",

    lastUpdated: isSinhala
      ? "අවසන් යාවත්කාලීන කිරීම"
      : "Last Updated",

    noEmployee: isSinhala
      ? "සේවක තොරතුරු නොමැත"
      : "Employee details unavailable",

    joinFailed: isSinhala
      ? "සජීවී නිරීක්ෂණයට සම්බන්ධ වීමට නොහැකි විය."
      : "Unable to join live tracking.",

    awaitingBill: isSinhala
      ? "බිල්පත තහවුරු කිරීම"
      : "Awaiting Bill Confirmation",

    disputed: isSinhala
      ? "මිල පිළිබඳ ගැටලුවක්"
      : "Price Disputed",
  };

  const stageLabels = {
    travelling: t.travelling,
    arrived: t.arrived,
    working: t.working,
    finished: t.finished,
    not_started: t.waiting
  };

  // =====================================
  // SOCKET GPS UPDATE
  // =====================================

  const applyLocationUpdate = useCallback(
    (payload) => {
      if (!payload) return;

      if (
        payload.bookingId &&
        String(payload.bookingId) !== String(booking._id)
      ) {
        return;
      }

      const location =
        getCoordinates(payload.location) ||
        getCoordinates(payload);

      if (!location) return;

      setTracking((previous) => ({
        ...(previous || {}),
        location,
        lastUpdatedAt:
          payload.lastUpdatedAt ||
          new Date().toISOString()
      }));
    },
    [booking._id]
  );

  // =====================================
  // LOAD TRACKING AND JOIN SOCKET ROOM
  // =====================================

  useEffect(() => {
    let isMounted = true;
    let socket = null;
    let socketUpdateReceived = false;

    const token = getToken();

    setSocketConnected(false);
    setTracking(null);

    const loadTracking = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await axios.get(
          `${API_URL}/customer/bookings/tracking`,
          {
            params: {
              bookingNumber
            },
            headers: {
              ...(token
                ? { Authorization: `Bearer ${token}` }
                : {}),
              "x-customer-phone": customerPhone
            }
          }
        );

        if (!isMounted) return;

        const result = getTrackingResponse(
          response.data
        );

        const employeeLocation = getCoordinates(
          result.location
        );

        setTracking((previous) => ({
          ...result,
          location: employeeLocation,
          jobStage:
            result.jobStage ||
            booking.jobStage ||
            "not_started",
          lastUpdatedAt:
            result.lastUpdatedAt || null,
          isActive: Boolean(result.isActive),

          // Do not overwrite a newer socket GPS update
          // with an older HTTP response.
          ...(socketUpdateReceived
            ? {
              location:
                previous?.location || employeeLocation,
              lastUpdatedAt:
                previous?.lastUpdatedAt ||
                result.lastUpdatedAt,
              isActive: previous?.isActive,
              jobStage:
                previous?.jobStage || result.jobStage
            }
            : {})
        }));

      } catch (err) {
        console.error("Booking tracking error:", err);

        if (isMounted) {
          setError(
            err.response?.data?.message || t.failed
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    if (!bookingNumber || !customerPhone) {
      setLoading(false);
      setError(t.failed);
      return;
    }

    loadTracking();

    socket = io(SOCKET_URL, {
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000
    });

    socketRef.current = socket;

    socket.on("connect", () => {
      if (!isMounted) return;

      // This runs on both initial connection
      // and reconnection.
      socket.emit(
        "customer:join_booking",
        {
          bookingNumber,
          customerPhone
        },
        (result) => {
          if (!isMounted) return;

          if (result?.success) {
            setSocketConnected(true);
          } else {
            setSocketConnected(false);

            console.error(
              "Unable to join tracking room:",
              result?.message
            );

            setError(result?.message || t.joinFailed);
          }
        }
      );
    });

    socket.on("disconnect", () => {
      if (isMounted) {
        setSocketConnected(false);
      }
    });

    socket.on("connect_error", (socketError) => {
      console.error("Tracking socket error:", socketError);

      if (isMounted) {
        setSocketConnected(false);
      }
    });

    socket.on("employee:location", (data) => {
      if (!isMounted) return;

      if (
        data?.bookingId &&
        String(data.bookingId) !== String(booking._id)
      ) {
        return;
      }

      socketUpdateReceived = true;
      applyLocationUpdate(data);
    });

    socket.on("employee:tracking_stopped", (data) => {
      if (!isMounted) return;

      if (
        data?.bookingId &&
        String(data.bookingId) !== String(booking._id)
      ) {
        return;
      }

      socketUpdateReceived = true;

      setTracking((previous) => ({
        ...(previous || {}),
        isActive: false,
        stoppedAt: data?.stoppedAt || null,
        jobStage: data?.jobStage || "finished"
      }));
    });

    return () => {
      isMounted = false;

      if (socket) {
        if (socket.connected) {
          socket.emit("customer:leave_booking", {
            bookingNumber,
            customerPhone
          });
        }

        socket.removeAllListeners();
        socket.disconnect();
      }

      socketRef.current = null;
    };

    // Language changes do not require a new socket connection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    bookingNumber,
    booking._id,
    booking.jobStage,
    customerPhone,
    applyLocationUpdate
  ]);

  // Backend response uses tracking.employee.
  const employeeName =
    tracking?.employee?.name ||
    booking.assignedEmployee?.name ||
    "";

  const employeeContact =
    tracking?.employee?.contactNumber ||
    booking.assignedEmployee?.contactNumber ||
    "";

  const stage = normalizeStatus(
    tracking?.jobStage ||
    booking.jobStage ||
    "not_started"
  );

  const stageLabel =
    stageLabels[stage] || t.waiting;

  const isTrackingLive =
    socketConnected && tracking?.isActive === true;

  return (
    <div className="customer-booking-tracking">

      <div className="customer-booking-tracking-header">
        <div className="customer-booking-tracking-title">
          <Navigation size={19} />
          {t.tracking}
        </div>

        <span className="customer-booking-live-indicator">
          <span
            className="customer-booking-live-dot"
            style={{
              background: isTrackingLive
                ? "#15803D"
                : "#94A3B8"
            }}
          />

          {isTrackingLive
            ? t.live
            : tracking?.jobStage === "finished"
              ? t.stopped
              : t.offline}
        </span>
      </div>

      {/* Employee details */}
      <div className="customer-booking-employee">
        <div className="customer-booking-employee-header">
          <User size={18} />
          {t.employee}
        </div>

        <div className="customer-booking-employee-details">
          <div className="customer-booking-employee-item">
            <User size={18} />

            <div>
              <span>{t.employeeName}</span>
              <strong>
                {employeeName || t.noEmployee}
              </strong>
            </div>
          </div>

          <div className="customer-booking-employee-item">
            <Phone size={18} />

            <div>
              <span>{t.employeePhone}</span>

              <strong>
                {employeeContact ? (
                  <a
                    href={`tel:${employeeContact}`}
                    style={{
                      color: "#010038",
                      textDecoration: "none"
                    }}
                  >
                    {employeeContact}
                  </a>
                ) : (
                  t.noEmployee
                )}
              </strong>
            </div>
          </div>
        </div>
      </div>

      {/* Job stage */}
      <div className="customer-booking-tracking-status">
        <span
          className={`customer-booking-tracking-stage ${["arrived", "finished", "working"].includes(stage)
            ? stage
            : ""
            }`}
        >
          <Wrench size={15} />
          {stageLabel}
        </span>
      </div>

      {/* Loading */}
      {loading && (
        <div className="customer-booking-tracking-message">
          <RefreshCw
            size={17}
            className="customer-bookings-spin"
          />
          {t.loading}
        </div>
      )}

      {/* Error */}
      {!loading && error && (
        <div className="customer-booking-tracking-message error">
          <AlertCircle size={17} />
          {error}
        </div>
      )}

      {/* Map */}
      {!loading && !error && (
        <BookingTrackingMap
          tracking={tracking}
          customerLocation={booking.customerLocation}
          isSinhala={isSinhala}
        />
      )}

      {/* Tracking information */}
      {!loading && !error && (
        <div className="customer-booking-tracking-info">
          <div className="customer-booking-tracking-info-item">
            <span>{t.lastUpdated}</span>

            <strong>
              {formatTrackingTime(
                tracking?.lastUpdatedAt,
                isSinhala
              )}
            </strong>
          </div>

          <div className="customer-booking-tracking-info-item">
            <span>{t.tracking}</span>

            <strong>
              {isTrackingLive
                ? t.live
                : tracking?.jobStage === "finished"
                  ? t.stopped
                  : t.offline}
            </strong>
          </div>
        </div>
      )}

    </div>
  );
}

// =====================================
// MAIN CUSTOMER BOOKINGS COMPONENT
// =====================================

function CustomerBookings() {
  const language =
    localStorage.getItem("nextgarage_language") || "en";

  const isSinhala = language === "si";

  const [bookings, setBookings] = useState([]);
  const [activeFilter, setActiveFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [expandedTracking, setExpandedTracking] =
    useState({});

  const customerPhone = getCustomerPhone();

  const t = {
    title: isSinhala
      ? "මගේ වෙන්කිරීම්"
      : "My Bookings",

    subtitle: isSinhala
      ? "ඔබගේ සියලුම වාහන සේවා වෙන්කිරීම් මෙතැනින් බලන්න."
      : "View and track all your vehicle service bookings.",

    total: isSinhala ? "සියලුම වෙන්කිරීම්" : "Total Bookings",
    pending: isSinhala ? "අපේක්ෂිත" : "Pending",
    accepted: isSinhala ? "පිළිගත්" : "Accepted",
    completed: isSinhala ? "සම්පූර්ණ කළ" : "Completed",

    all: isSinhala ? "සියල්ල" : "All",
    refresh: isSinhala ? "නැවත පූරණය" : "Refresh",

    loading: isSinhala
      ? "වෙන්කිරීම් පූරණය වෙමින්..."
      : "Loading bookings...",

    noBookings: isSinhala
      ? "ඔබට තවමත් වෙන්කිරීම් නොමැත."
      : "You don't have any bookings yet.",

    noFilterBookings: isSinhala
      ? "මෙම තත්ත්වයට අදාළ වෙන්කිරීම් නොමැත."
      : "No bookings found for this status.",

    bookingNumber: isSinhala
      ? "වෙන්කිරීම් අංකය"
      : "Booking Number",

    provider: isSinhala
      ? "සේවා සපයන්නා"
      : "Service Provider",

    service: isSinhala ? "සේවාව" : "Service",
    vehicle: isSinhala ? "වාහන වර්ගය" : "Vehicle Type",

    vehicleNumber: isSinhala
      ? "වාහන අංකය"
      : "Vehicle Number",

    issue: isSinhala
      ? "ගැටලුව"
      : "Problem Description",

    location: isSinhala
      ? "ස්ථානය"
      : "Service Location",

    phone: isSinhala
      ? "දුරකථන අංකය"
      : "Phone Number",

    date: isSinhala
      ? "වෙන්කළ දිනය"
      : "Booking Date",

    unknown: isSinhala
      ? "සඳහන් කර නැත"
      : "Not specified",

    error: isSinhala
      ? "වෙන්කිරීම් ලබා ගැනීමට නොහැකි විය."
      : "Unable to load bookings.",

    retry: isSinhala
      ? "නැවත උත්සාහ කරන්න"
      : "Try Again",

    rejected: isSinhala
      ? "ප්‍රතික්ෂේප කළ"
      : "Rejected",

    cancelled: isSinhala
      ? "අවලංගු කළ"
      : "Cancelled",

    inProgress: isSinhala
      ? "සිදු කරමින් පවතී"
      : "In Progress",

    pendingPayment: isSinhala
      ? "මිල තහවුරු කිරීම අපේක්ෂිතයි"
      : "Awaiting Price Confirmation",

    disputed: isSinhala
      ? "මිල පිළිබඳ ගැටලුවක්"
      : "Price Disputed",

    unknownStatus: isSinhala ? "වෙනත්" : "Other",

    track: isSinhala
      ? "සේවකයාගේ ස්ථානය බලන්න"
      : "Track Employee",

    hideTracking: isSinhala
      ? "ස්ථාන නිරීක්ෂණය වසන්න"
      : "Hide Tracking"
  };

  // =====================================
  // FETCH BOOKINGS
  // =====================================

  const fetchBookings = useCallback(async () => {
    const token = getToken();
    const phone = getCustomerPhone();

    if (!token) {
      setError(
        isSinhala
          ? "කරුණාකර නැවත Login වන්න."
          : "Please log in again."
      );

      setBookings([]);
      setLoading(false);
      return;
    }

    if (!phone) {
      setError(
        isSinhala
          ? "ඔබගේ දුරකථන අංකය සොයාගත නොහැක."
          : "Customer phone number could not be found."
      );

      setBookings([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await axios.get(
        `${API_URL}/customer/bookings/my-bookings`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "x-customer-phone": phone
          }
        }
      );

      setBookings(extractBookings(response.data));

    } catch (err) {
      console.error("Customer bookings error:", err);

      setError(
        err.response?.data?.message || t.error
      );

      setBookings([]);

    } finally {
      setLoading(false);
    }
  }, [isSinhala, t.error]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  // =====================================
  // STATUS INFORMATION
  // =====================================

  const getStatusInfo = (status) => {
    const normalized = normalizeStatus(status);

    const statuses = {
      pending: {
        label: t.pending,
        className: "pending",
        icon: Clock
      },

      accepted: {
        label: t.accepted,
        className: "accepted",
        icon: CheckCircle2
      },

      confirmed: {
        label: t.accepted,
        className: "accepted",
        icon: CheckCircle2
      },

      in_progress: {
        label: t.inProgress,
        className: "in-progress",
        icon: Wrench
      },

      awaiting_price_confirmation: {
        label: t.pendingPayment,
        className: "pending-payment",
        icon: Clock
      },

      price_disputed: {
        label: t.disputed,
        className: "rejected",
        icon: AlertCircle
      },

      completed: {
        label: t.completed,
        className: "completed",
        icon: CheckCircle2
      },

      rejected: {
        label: t.rejected,
        className: "rejected",
        icon: XCircle
      },

      cancelled: {
        label: t.cancelled,
        className: "cancelled",
        icon: XCircle
      }
    };

    return statuses[normalized] || {
      label: t.unknownStatus,
      className: "other",
      icon: AlertCircle
    };
  };

  // =====================================
  // PROVIDER INFORMATION
  // =====================================

  const getProviderName = (booking) => {
    const provider =
      booking.provider || booking.providerId;

    if (typeof provider === "string") {
      return t.provider;
    }

    return (
      provider?.businessName ||
      provider?.name ||
      t.provider
    );
  };

  const getServiceName = (booking) => {
    const service =
      booking.service || booking.serviceId;

    if (typeof service === "string") {
      return t.unknown;
    }

    return (
      service?.serviceName ||
      service?.category ||
      booking.serviceName ||
      t.unknown
    );
  };

  // =====================================
  // BOOKING DATE
  // =====================================

  const getBookingDate = (booking) => {
    const date =
      booking.createdAt ||
      booking.bookingDate ||
      booking.date;

    if (!date) return t.unknown;

    const parsed = new Date(date);

    if (Number.isNaN(parsed.getTime())) {
      return t.unknown;
    }

    return parsed.toLocaleString(
      isSinhala ? "si-LK" : "en-GB",
      {
        dateStyle: "medium",
        timeStyle: "short"
      }
    );
  };

  // =====================================
  // STATUS COUNTS AND FILTERS
  // =====================================

  const countStatus = (status) =>
    bookings.filter((booking) => {
      const currentStatus = normalizeStatus(
        booking.status || booking.bookingStatus
      );

      if (status === "accepted") {
        return ["accepted", "confirmed"].includes(
          currentStatus
        );
      }

      return currentStatus === status;
    }).length;

  const filteredBookings =
    activeFilter === "all"
      ? bookings
      : bookings.filter((booking) => {
        const status = normalizeStatus(
          booking.status || booking.bookingStatus
        );

        if (activeFilter === "accepted") {
          return ["accepted", "confirmed"].includes(
            status
          );
        }

        return status === activeFilter;
      });

  const filters = [
    {
      key: "all",
      label: t.all,
      count: bookings.length
    },
    {
      key: "pending",
      label: t.pending,
      count: countStatus("pending")
    },
    {
      key: "accepted",
      label: t.accepted,
      count: countStatus("accepted")
    },
    {
      key: "in_progress",
      label: t.inProgress,
      count: countStatus("in_progress")
    },
    {
      key: "completed",
      label: t.completed,
      count: countStatus("completed")
    },
    {
      key: "rejected",
      label: t.rejected,
      count: countStatus("rejected")
    },
    {
      key: "awaiting_price_confirmation",
      label: t.awaitingBill,
      count: countStatus("awaiting_price_confirmation")
    },
    {
      key: "price_disputed",
      label: t.disputed,
      count: countStatus("price_disputed")
    },
  ];

  // =====================================
  // TRACKING VISIBILITY
  // =====================================

  const toggleTracking = (bookingId) => {
    setExpandedTracking((previous) => ({
      ...previous,
      [bookingId]: !previous[bookingId]
    }));
  };

  const canTrackBooking = (status) =>
    [
      "accepted",
      "in_progress",
      "awaiting_price_confirmation",
      "price_disputed",
      "completed"
    ].includes(normalizeStatus(status));

  // =====================================
  // RENDER
  // =====================================

  return (
    <DashboardLayout role="customer">
      <div className="customer-bookings-page">

        {/* PAGE HEADER */}
        <div className="customer-bookings-header">
          <div>
            <span className="customer-bookings-eyebrow">
              NEXTGARAGE LK
            </span>

            <h1>{t.title}</h1>
            <p>{t.subtitle}</p>
          </div>

          <button
            className="customer-bookings-refresh"
            onClick={fetchBookings}
            disabled={loading}
          >
            <RefreshCw
              size={17}
              className={
                loading ? "customer-bookings-spin" : ""
              }
            />
            {t.refresh}
          </button>
        </div>

        {/* SUMMARY CARDS */}
        <div className="customer-bookings-stats">

          <div className="customer-bookings-stat total">
            <div className="customer-bookings-stat-icon">
              <ClipboardList size={23} />
            </div>

            <div>
              <span>{t.total}</span>
              <strong>{bookings.length}</strong>
            </div>
          </div>

          <div className="customer-bookings-stat pending">
            <div className="customer-bookings-stat-icon">
              <Clock size={23} />
            </div>

            <div>
              <span>{t.pending}</span>
              <strong>{countStatus("pending")}</strong>
            </div>
          </div>

          <div className="customer-bookings-stat accepted">
            <div className="customer-bookings-stat-icon">
              <CheckCircle2 size={23} />
            </div>

            <div>
              <span>{t.accepted}</span>
              <strong>{countStatus("accepted")}</strong>
            </div>
          </div>

          <div className="customer-bookings-stat completed">
            <div className="customer-bookings-stat-icon">
              <CheckCircle2 size={23} />
            </div>

            <div>
              <span>{t.completed}</span>
              <strong>{countStatus("completed")}</strong>
            </div>
          </div>

        </div>

        {/* FILTERS */}
        <div className="customer-bookings-filters">
          {filters.map((filter) => (
            <button
              key={filter.key}
              className={
                activeFilter === filter.key ? "active" : ""
              }
              onClick={() => setActiveFilter(filter.key)}
            >
              {filter.label}
              <span>{filter.count}</span>
            </button>
          ))}
        </div>

        {/* LOADING */}
        {loading && (
          <div className="customer-bookings-message">
            <RefreshCw
              className="customer-bookings-spin"
              size={30}
            />
            <p>{t.loading}</p>
          </div>
        )}

        {/* ERROR */}
        {!loading && error && (
          <div className="customer-bookings-error">
            <AlertCircle size={23} />
            <p>{error}</p>

            <button onClick={fetchBookings}>
              {t.retry}
            </button>
          </div>
        )}

        {/* EMPTY STATE */}
        {!loading && !error && bookings.length === 0 && (
          <div className="customer-bookings-empty">
            <div>
              <ClipboardList size={38} />
            </div>

            <h3>{t.noBookings}</h3>

            <p>
              {isSinhala
                ? "සේවා සපයන්නෙකු තෝරා ඔබගේ පළමු වෙන්කිරීම සිදු කරන්න."
                : "Choose a service provider to make your first booking."}
            </p>
          </div>
        )}

        {/* FILTER EMPTY STATE */}
        {!loading &&
          !error &&
          bookings.length > 0 &&
          filteredBookings.length === 0 && (
            <div className="customer-bookings-empty">
              <AlertCircle size={35} />
              <h3>{t.noFilterBookings}</h3>
            </div>
          )}

        {/* BOOKING CARDS */}
        {!loading &&
          !error &&
          filteredBookings.length > 0 && (
            <div className="customer-bookings-list">

              {filteredBookings.map((booking) => {
                const currentStatus =
                  booking.status || booking.bookingStatus;

                const status = getStatusInfo(currentStatus);
                const StatusIcon = status.icon;

                const provider =
                  booking.provider || booking.providerId;

                const providerPhone =
                  typeof provider === "object"
                    ? provider?.phone || provider?.phoneNumber
                    : "";

                const bookingId = booking._id;

                const isTrackingOpen = Boolean(
                  expandedTracking[bookingId]
                );

                const showTracking =
                  canTrackBooking(currentStatus);

                return (
                  <article
                    className="customer-booking-card"
                    key={bookingId}
                  >

                    {/* CARD HEADER */}
                    <div className="customer-booking-card-header">
                      <div>
                        <span>{t.bookingNumber}</span>

                        <strong>
                          {booking.bookingNumber ||
                            bookingId?.slice(-8)?.toUpperCase() ||
                            "N/A"}
                        </strong>
                      </div>

                      <span
                        className={`customer-booking-status ${status.className}`}
                      >
                        <StatusIcon size={15} />
                        {status.label}
                      </span>
                    </div>

                    {/* CARD DETAILS */}
                    <div className="customer-booking-card-body">

                      <div className="customer-booking-detail">
                        <Wrench size={17} />
                        <div>
                          <span>{t.provider}</span>
                          <strong>
                            {getProviderName(booking)}
                          </strong>
                        </div>
                      </div>

                      <div className="customer-booking-detail">
                        <ClipboardList size={17} />
                        <div>
                          <span>{t.service}</span>
                          <strong>
                            {getServiceName(booking)}
                          </strong>
                        </div>
                      </div>

                      <div className="customer-booking-detail">
                        <Car size={17} />
                        <div>
                          <span>{t.vehicle}</span>
                          <strong>
                            {booking.vehicleType || t.unknown}
                          </strong>
                        </div>
                      </div>

                      <div className="customer-booking-detail">
                        <FileText size={17} />
                        <div>
                          <span>{t.vehicleNumber}</span>
                          <strong>
                            {booking.vehicleNumber || t.unknown}
                          </strong>
                        </div>
                      </div>

                      <div className="customer-booking-detail">
                        <MapPin size={17} />
                        <div>
                          <span>{t.location}</span>
                          <strong>
                            {booking.locationAddress ||
                              booking.address ||
                              t.unknown}
                          </strong>
                        </div>
                      </div>

                      {providerPhone && (
                        <div className="customer-booking-detail">
                          <Phone size={17} />
                          <div>
                            <span>{t.phone}</span>
                            <strong>{providerPhone}</strong>
                          </div>
                        </div>
                      )}

                      <div className="customer-booking-detail full">
                        <FileText size={17} />
                        <div>
                          <span>{t.issue}</span>
                          <strong>
                            {booking.issueDescription ||
                              t.unknown}
                          </strong>
                        </div>
                      </div>

                    </div>

                    {/* CUSTOMER FINAL BILL */}

                    {[
                      "awaiting_price_confirmation",
                      "price_disputed",
                      "completed"
                    ].includes(normalizeStatus(currentStatus)) && (
                        <CustomerBookingBill
                          booking={booking}
                          isSinhala={isSinhala}
                          onUpdated={fetchBookings}
                        />
                      )}

                    {/* TRACKING BUTTON */}
                    {showTracking && (
                      <div style={{ padding: "0 21px 17px" }}>
                        <button
                          type="button"
                          className="customer-booking-track-btn"
                          onClick={() => toggleTracking(bookingId)}
                          aria-expanded={isTrackingOpen}
                        >
                          {isTrackingOpen ? (
                            <EyeOff size={17} />
                          ) : (
                            <Navigation size={17} />
                          )}

                          {isTrackingOpen
                            ? t.hideTracking
                            : t.track}
                        </button>
                      </div>
                    )}

                    {/* INLINE LIVE TRACKING PANEL */}
                    {isTrackingOpen && showTracking && (
                      <BookingTrackingPanel
                        booking={booking}
                        isSinhala={isSinhala}
                        customerPhone={customerPhone}
                      />
                    )}

                    {/* CARD FOOTER */}
                    <div className="customer-booking-card-footer">
                      <span>
                        <CalendarDays size={15} />
                        {t.date}: {getBookingDate(booking)}
                      </span>
                    </div>

                  </article>
                );
              })}

            </div>
          )}

      </div>
    </DashboardLayout>
  );
}

export default CustomerBookings;