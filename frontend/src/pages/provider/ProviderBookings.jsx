import { useCallback, useEffect, useState } from "react";
import axios from "axios";

import {
  CalendarDays,
  Car,
  CheckCircle2,
  Clock,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  Wrench,
  XCircle,
  PlayCircle,
  ClipboardList,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  UserRound,
  X,
  ExternalLink,
  Upload,
  ReceiptText,
  BadgeCheck,
  Percent,
  Building2,
} from "lucide-react";

import DashboardLayout from "../../components/dashboard/DashboardLayout";
import "./ProviderBookings.css";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const SERVER_URL = API_URL.replace(/\/api\/?$/, "");

const getToken = () =>
  localStorage.getItem("nextgarage_token") ||
  sessionStorage.getItem("nextgarage_token");

const getFileUrl = (filePath) => {
  if (!filePath) return "";

  if (/^https?:\/\//i.test(filePath)) {
    return filePath;
  }

  return `${SERVER_URL}${filePath.startsWith("/") ? "" : "/"}${filePath}`;
};

const STATUS_LIST = [
  "all",
  "pending",
  "accepted",
  "in_progress",
  "awaiting_price_confirmation",
  "price_disputed",
  "completed",
  "rejected",
  "cancelled",
];

// =========================================
// TRANSLATIONS
// =========================================

const translations = {
  en: {
    title: "My Bookings",
    subtitle: "Manage your customer service requests",
    total: "Total Bookings",
    pending: "Pending",
    accepted: "Accepted",
    inProgress: "In Progress",
    completed: "Completed",
    all: "All Bookings",
    awaiting: "Awaiting Price",
    disputed: "Price Disputed",
    rejected: "Rejected",
    cancelled: "Cancelled",
    search: "Search booking number, customer name or phone",
    vehicle: "Vehicle Type",
    allVehicles: "All Vehicles",
    from: "From Date",
    to: "To Date",
    newest: "Newest First",
    oldest: "Oldest First",
    refresh: "Refresh",
    loading: "Loading bookings...",
    noBookings: "No bookings found",
    noBookingsDesc: "There are no bookings matching your filters.",
    customer: "Customer",
    phone: "Phone",
    vehicleNumber: "Vehicle Number",
    service: "Requested Service",
    issue: "Vehicle Issue",
    location: "Location",
    date: "Booking Date",
    bookingNumber: "Booking Number",
    accept: "Accept",
    reject: "Reject",
    start: "Start Service",
    finish: "Finish Service",
    submitPrice: "Submit Final Bill",
    viewMap: "View Location",
    previous: "Previous",
    next: "Next",
    page: "Page",
    of: "of",
    results: "bookings",
    rejectPrompt: "Rejection reason (optional)",
    acceptConfirm: "Enter the employee details assigned to this booking.",
    acceptTitle: "Accept Booking",
    acceptSuccess: "Booking accepted and employee assigned!",
    rejectTitle: "Reject Booking?",
    rejectConfirm: "Are you sure you want to reject this booking?",
    rejectSuccess: "Booking rejected successfully!",
    startTitle: "Start Service?",
    startConfirm: "Start the service and activate employee tracking?",
    startSuccess: "Service started and tracking activated!",
    finishTitle: "Finish Service?",
    finishConfirm:
      "Confirm that the service is finished. Employee tracking will stop.",
    finishSuccess: "Service finished and tracking stopped!",
    priceTitle: "Submit Final Bill",
    priceConfirm:
      "Enter the garage fee and discount. The travel fee and total are calculated below using the booking distance and rate per KM.",
    priceSuccess: "Final bill submitted successfully!",
    invalidPrice: "Please enter a valid garage fee.",
    invalidDiscount: "Please enter a valid discount amount.",
    yesAccept: "Accept Booking",
    yesReject: "Yes, Reject",
    yesStart: "Yes, Start",
    yesFinish: "Finish Service",
    confirm: "Confirm",
    cancel: "Cancel",
    success: "Booking updated successfully.",
    error: "Something went wrong. Please try again.",
    errorTitle: "Error",
    successTitle: "Success",
    unauthorized: "Please login again.",
    filterStatus: "Status",
    price: "Final Price",
    noAddress: "Address not provided",
    mapTitle: "Customer Location",
    close: "Close",
    openGoogleMaps: "Open in Google Maps",
    employee: "Assigned Employee",
    employeePhone: "Employee Contact Number",
    unassigned: "Not assigned",
    employeeName: "Employee Name",
    employeeContact: "Employee Contact Number",
    garageFee: "Garage Fee",
    discount: "Discount",
    subtotal: "Subtotal",
    totalAmount: "Total Amount",
    receipt: "Receipt",
    uploadReceipt: "Upload Receipt",
    receiptRequired: "Please select a receipt file.",
    receiptType: "Select a PDF, JPG, JPEG or PNG file.",
    receiptSize: "Receipt must be 5 MB or smaller.",
    viewReceipt: "View Receipt",
    breakdown: "Price Breakdown",
    submitting: "Submitting...",
    waiting: "Waiting for customer price confirmation",
    paymentMethod: "Payment Method",
    cash: "Cash",
    bankTransfer: "Bank Transfer",
    card: "Card",
    other: "Other",
    otherPayment: "Specify Payment Method",
    distance: "Road Distance",
    travelFee: "Travel Fee",
    ratePerKm: "Rate per KM",
    disputeReason: "Customer Dispute Reason",
    finishFirst: "Finish the service before submitting the bill.",
    jobFinished: "Service finished. Submit the final bill.",
    revisedBill: "Submit Revised Bill",
    discountTooHigh: "Discount cannot be greater than the subtotal.",
    completedInfo: "Customer confirmed the final bill.",
    payment: "Payment",
  },

  si: {
    title: "මගේ වෙන් කිරීම්",
    subtitle: "පාරිභෝගික සේවා ඉල්ලීම් කළමනාකරණය කරන්න",
    total: "මුළු වෙන් කිරීම්",
    pending: "පොරොත්තුවෙන්",
    accepted: "පිළිගත්",
    inProgress: "සේවාව සිදුවෙමින්",
    completed: "සම්පූර්ණයි",
    all: "සියලු වෙන් කිරීම්",
    awaiting: "මිල තහවුරු කිරීමට",
    disputed: "මිල පිළිබඳ ගැටලුවක්",
    rejected: "ප්‍රතික්ෂේප කළ",
    cancelled: "අවලංගු කළ",
    search: "Booking අංකය, නම හෝ දුරකථනය සොයන්න",
    vehicle: "වාහන වර්ගය",
    allVehicles: "සියලු වාහන",
    from: "ආරම්භක දිනය",
    to: "අවසන් දිනය",
    newest: "අලුත්ම ඒවා මුලින්",
    oldest: "පැරණිම ඒවා මුලින්",
    refresh: "නැවත ලබාගන්න",
    loading: "වෙන් කිරීම් ලබාගනිමින්...",
    noBookings: "වෙන් කිරීම් හමු නොවීය",
    noBookingsDesc: "තෝරාගත් පෙරහන්වලට ගැළපෙන වෙන් කිරීම් නොමැත.",
    customer: "පාරිභෝගිකයා",
    phone: "දුරකථන අංකය",
    vehicleNumber: "වාහන අංකය",
    service: "ඉල්ලා ඇති සේවාව",
    issue: "වාහනයේ ගැටලුව",
    location: "ස්ථානය",
    date: "වෙන් කළ දිනය",
    bookingNumber: "වෙන් කිරීමේ අංකය",
    accept: "පිළිගන්න",
    reject: "ප්‍රතික්ෂේප කරන්න",
    start: "සේවාව ආරම්භ කරන්න",
    finish: "සේවාව අවසන් කරන්න",
    submitPrice: "අවසන් බිල යවන්න",
    viewMap: "ස්ථානය බලන්න",
    previous: "පෙර",
    next: "ඊළඟ",
    page: "පිටුව",
    of: "/",
    results: "වෙන් කිරීම්",
    rejectPrompt: "ප්‍රතික්ෂේප කිරීමට හේතුව (අනිවාර්ය නොවේ)",
    acceptConfirm: "මෙම වෙන් කිරීමට පත් කරන සේවකයාගේ විස්තර ඇතුළත් කරන්න.",
    acceptTitle: "වෙන් කිරීම පිළිගන්න",
    acceptSuccess: "වෙන් කිරීම පිළිගෙන සේවකයා පත් කරන ලදී!",
    rejectTitle: "වෙන් කිරීම ප්‍රතික්ෂේප කරන්නද?",
    rejectConfirm: "මෙම වෙන් කිරීම ප්‍රතික්ෂේප කිරීමට අවශ්‍යද?",
    rejectSuccess: "වෙන් කිරීම ප්‍රතික්ෂේප කරන ලදී!",
    startTitle: "සේවාව ආරම්භ කරන්නද?",
    startConfirm: "සේවාව ආරම්භ කර සේවකයාගේ tracking සක්‍රිය කරන්නද?",
    startSuccess: "සේවාව ආරම්භ කර tracking සක්‍රිය කරන ලදී!",
    finishTitle: "සේවාව අවසන් කරන්නද?",
    finishConfirm:
      "සේවාව අවසන් බව තහවුරු කරන්න. Employee tracking නතර වේ.",
    finishSuccess: "සේවාව අවසන් කර tracking නතර කරන ලදී!",
    priceTitle: "අවසන් බිල යවන්න",
    priceConfirm:
      "ගරාජ් ගාස්තුව සහ වට්ටම ඇතුළත් කරන්න. Booking එකේ දුර සහ කි.මී. ගාස්තුව අනුව ගමන් ගාස්තුව සහ මුළු මුදල පහතින් ගණනය වේ.",
    priceSuccess: "අවසන් බිල සාර්ථකව යවන ලදී!",
    invalidPrice: "වලංගු ගරාජ් ගාස්තුවක් ඇතුළත් කරන්න.",
    invalidDiscount: "වලංගු වට්ටම් මුදලක් ඇතුළත් කරන්න.",
    yesAccept: "පිළිගන්න",
    yesReject: "ඔව්, ප්‍රතික්ෂේප කරන්න",
    yesStart: "ඔව්, ආරම්භ කරන්න",
    yesFinish: "සේවාව අවසන් කරන්න",
    confirm: "තහවුරු කරන්න",
    cancel: "අවලංගු කරන්න",
    success: "වෙන් කිරීම සාර්ථකව යාවත්කාලීන කරන ලදී.",
    error: "දෝෂයක් ඇති විය. නැවත උත්සාහ කරන්න.",
    errorTitle: "දෝෂයකි",
    successTitle: "සාර්ථකයි",
    unauthorized: "කරුණාකර නැවත Login වන්න.",
    filterStatus: "තත්ත්වය",
    price: "අවසන් මිල",
    noAddress: "ලිපිනයක් ලබා දී නැත",
    mapTitle: "පාරිභෝගික ස්ථානය",
    close: "වසන්න",
    openGoogleMaps: "Google Maps හි විවෘත කරන්න",
    employee: "පත් කළ සේවකයා",
    employeePhone: "සේවකයාගේ දුරකථන අංකය",
    unassigned: "පත් කර නැත",
    employeeName: "සේවකයාගේ නම",
    employeeContact: "සේවකයාගේ දුරකථන අංකය",
    garageFee: "ගරාජ් ගාස්තුව",
    discount: "වට්ටම",
    subtotal: "උප එකතුව",
    totalAmount: "මුළු මුදල",
    receipt: "රිසිට්පත",
    uploadReceipt: "රිසිට්පත Upload කරන්න",
    receiptRequired: "කරුණාකර රිසිට්පතක් තෝරන්න.",
    receiptType: "PDF, JPG, JPEG හෝ PNG ගොනුවක් තෝරන්න.",
    receiptSize: "රිසිට්පත 5 MB හෝ ඊට අඩු විය යුතුය.",
    viewReceipt: "රිසිට්පත බලන්න",
    breakdown: "මිල විස්තරය",
    submitting: "යවමින්...",
    waiting: "පාරිභෝගිකයාගේ මිල තහවුරු කිරීම බලාපොරොත්තුවෙන්",
    paymentMethod: "ගෙවීම් ක්‍රමය",
    cash: "මුදල්",
    bankTransfer: "බැංකු මාරු කිරීම",
    card: "කාඩ්පත",
    other: "වෙනත්",
    otherPayment: "ගෙවීම් ක්‍රමය සඳහන් කරන්න",
    distance: "මාර්ග දුර",
    travelFee: "ගමන් ගාස්තුව",
    ratePerKm: "කි.මී. එකකට ගාස්තුව",
    disputeReason: "පාරිභෝගිකයාගේ විරෝධතා හේතුව",
    finishFirst: "බිල යැවීමට පෙර සේවාව අවසන් කරන්න.",
    jobFinished: "සේවාව අවසන්. දැන් අවසන් බිල යවන්න.",
    revisedBill: "සංශෝධිත බිල යවන්න",
    discountTooHigh: "වට්ටම උප එකතුවට වඩා වැඩි විය නොහැක.",
    completedInfo: "පාරිභෝගිකයා අවසන් බිල තහවුරු කර ඇත.",
    payment: "ගෙවීම",
  },
};

// =========================================
// HELPERS
// =========================================

const formatDate = (date, language) => {
  if (!date) return "—";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return "—";

  return parsed.toLocaleString(
    language === "si" ? "si-LK" : "en-GB",
    {
      dateStyle: "medium",
      timeStyle: "short",
    }
  );
};

const formatStatus = (status, t) => {
  const labels = {
    pending: t.pending,
    accepted: t.accepted,
    in_progress: t.inProgress,
    awaiting_price_confirmation: t.awaiting,
    price_disputed: t.disputed,
    completed: t.completed,
    rejected: t.rejected,
    cancelled: t.cancelled,
  };

  return labels[status] || status;
};

const money = (value) =>
  `Rs. ${Number(value || 0).toLocaleString("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const getEmployee = (booking) => {
  const employee = booking.assignedEmployee || {};

  return {
    name: employee.name || "",
    contact: employee.contactNumber || "",
  };
};

const getBreakdown = (booking) => {
  const billing = booking.billing || {};

  const distanceKm = Number(billing.distanceKm ?? 0);
  const ratePerKm = Number(billing.ratePerKm ?? 0);
  const hasDistanceAndRate =
    billing.distanceKm != null && billing.ratePerKm != null;

  // Always calculate travel fee from the booking distance and rate per KM.
  const travelFee = hasDistanceAndRate
    ? Math.round(distanceKm * ratePerKm * 100) / 100
    : Number(billing.travelFee || 0);

  const garageFee = Number(billing.garageFee || 0);
  const discount = Number(billing.discount || 0);
  const subtotal = Math.round((travelFee + garageFee) * 100) / 100;
  const calculatedTotal = Math.max(
    0,
    Math.round((subtotal - discount) * 100) / 100
  );

  return {
    distanceKm,
    ratePerKm,
    travelFee,
    garageFee,
    discount,
    subtotal,
    total:
      billing.total != null || booking.finalPrice != null
        ? Number(billing.total ?? booking.finalPrice)
        : calculatedTotal,
    billImageUrl: billing.billImageUrl || "",
    paymentMethod: billing.paymentMethod || "",
    paymentMethodOther: billing.paymentMethodOther || "",
  };
};

// =========================================
// TOAST
// =========================================

function BookingToast({ notification, onClose, t }) {
  useEffect(() => {
    if (!notification) return;

    const timer = setTimeout(onClose, 4000);

    return () => clearTimeout(timer);
  }, [notification, onClose]);

  if (!notification) return null;

  return (
    <div
      className={`pb-react-toast pb-toast-${notification.type}`}
      role={notification.type === "error" ? "alert" : "status"}
    >
      {notification.type === "success" ? (
        <CheckCircle2 size={23} />
      ) : (
        <AlertCircle size={23} />
      )}

      <div className="pb-toast-content">
        <strong>
          {notification.type === "success"
            ? t.successTitle
            : t.errorTitle}
        </strong>

        <span>{notification.message}</span>
      </div>

      <button
        type="button"
        className="pb-toast-close"
        onClick={onClose}
        aria-label={t.close}
      >
        <X size={18} />
      </button>
    </div>
  );
}

// =========================================
// PRICE BREAKDOWN
// =========================================

function PriceBreakdown({ booking, t }) {
  const billing = booking.billing || {};

  const hasBilling =
    billing.total != null ||
    booking.finalPrice != null;

  if (!hasBilling) return null;

  const values = getBreakdown(booking);

  return (
    <div className="pb-price-breakdown">
      <strong className="pb-breakdown-title">
        <ReceiptText size={18} />
        {t.breakdown}
      </strong>

      <div className="pb-price-line">
        <span>{t.distance}</span>
        <strong>{values.distanceKm.toFixed(2)} km</strong>
      </div>

      <div className="pb-price-line">
        <span>{t.ratePerKm}</span>
        <strong>{money(values.ratePerKm)}</strong>
      </div>

      <div className="pb-price-line">
        <span>{t.travelFee}</span>
        <strong>{money(values.travelFee)}</strong>
      </div>
      <div className="pb-price-line">
        <span>{values.distanceKm.toFixed(2)} km × {money(values.ratePerKm)}</span>
        <strong>{money(values.travelFee)}</strong>
      </div>

      <div className="pb-price-line">
        <span>{t.garageFee}</span>
        <strong>{money(values.garageFee)}</strong>
      </div>

      <div className="pb-price-line">
        <span>{t.discount}</span>
        <strong>- {money(values.discount)}</strong>
      </div>

      <div className="pb-price-line">
        <span>{t.subtotal}</span>
        <strong>{money(values.subtotal)}</strong>
      </div>

      <div className="pb-price-row">
        <span>{t.totalAmount}</span>
        <strong>{money(values.total)}</strong>
      </div>

      {values.paymentMethod && (
        <div className="pb-price-line">
          <span>{t.paymentMethod}</span>
          <strong>
            {values.paymentMethod === "other"
              ? values.paymentMethodOther || t.other
              : values.paymentMethod.replaceAll("_", " ")}
          </strong>
        </div>
      )}
    </div>
  );
}

// =========================================
// ACTION MODAL
// =========================================

function BookingActionModal({
  modal,
  value,
  setValue,
  employee,
  setEmployee,
  breakdown,
  setBreakdown,
  paymentMethod,
  setPaymentMethod,
  paymentMethodOther,
  setPaymentMethodOther,
  receipt,
  setReceipt,
  validationError,
  onClose,
  onConfirm,
  busy,
  t,
}) {
  useEffect(() => {
    if (!modal) return;

    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !busy) {
        onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () =>
      document.removeEventListener("keydown", handleKeyDown);
  }, [modal, busy, onClose]);

  if (!modal) return null;

  const isReject = modal.action === "reject";
  const isAccept = modal.action === "accept";
  const isPrice = modal.action === "submit-price";

  // Live bill preview. Use the booking's actual road distance and rate.
  const billing = modal.booking?.billing || {};
  const distanceKm = Number(billing.distanceKm ?? 0);
  const ratePerKm = Number(billing.ratePerKm ?? 0);
  const hasDistanceRate =
    billing.distanceKm != null && billing.ratePerKm != null;
  const storedTravelFee = Number(billing.travelFee || 0);
  const travelFee = hasDistanceRate
    ? Math.round(distanceKm * ratePerKm * 100) / 100
    : storedTravelFee;
  const garageFee = Math.max(0, Number(breakdown.garageFee) || 0);
  const discount = Math.max(0, Number(breakdown.discount) || 0);
  const subtotal = Math.round((travelFee + garageFee) * 100) / 100;
  const totalAmount =
    Math.round((subtotal - discount) * 100) / 100;

  return (
    <div
      className="pb-action-modal-overlay"
      onClick={() => !busy && onClose()}
    >
      <div
        className="pb-action-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pb-action-modal-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className="pb-action-modal-close"
          onClick={onClose}
          disabled={busy}
          aria-label={t.close}
        >
          <X size={20} />
        </button>

        <div
          className={`pb-action-modal-icon ${
            isReject ? "pb-modal-danger" : ""
          }`}
        >
          {isReject ? (
            <XCircle size={28} />
          ) : isPrice ? (
            <ReceiptText size={28} />
          ) : modal.action === "finish" ? (
            <CheckCircle2 size={28} />
          ) : modal.action === "start" ? (
            <PlayCircle size={28} />
          ) : (
            <UserRound size={28} />
          )}
        </div>

        <h2 id="pb-action-modal-title">{modal.title}</h2>
        <p>{modal.message}</p>

        <div className="pb-modal-booking-number">
          {t.bookingNumber}: {modal.booking.bookingNumber}
        </div>

        {/* ACCEPT: ASSIGN EMPLOYEE */}

        {isAccept && (
          <>
            <label className="pb-modal-input-label">
              {t.employeeName}

              <input
                type="text"
                value={employee.name}
                maxLength={100}
                placeholder={t.employeeName}
                disabled={busy}
                onChange={(event) =>
                  setEmployee((previous) => ({
                    ...previous,
                    name: event.target.value,
                  }))
                }
              />
            </label>

            <label className="pb-modal-input-label">
              {t.employeeContact}

              <input
                type="tel"
                value={employee.contactNumber}
                maxLength={20}
                placeholder={t.employeeContact}
                disabled={busy}
                onChange={(event) =>
                  setEmployee((previous) => ({
                    ...previous,
                    contactNumber: event.target.value,
                  }))
                }
              />
            </label>
          </>
        )}

        {/* REJECT */}

        {isReject && (
          <label className="pb-modal-input-label">
            {t.rejectPrompt}

            <textarea
              rows={3}
              value={value}
              onChange={(event) => setValue(event.target.value)}
              disabled={busy}
            />
          </label>
        )}

        {/* FINAL BILL */}

        {isPrice && (
          <div className="pb-price-form">
            <label className="pb-modal-input-label">
              <span className="pb-cost-label">
                <Building2 size={16} />
                {t.garageFee} (Rs.)
              </span>

              <input
                type="number"
                min="0"
                step="0.01"
                value={breakdown.garageFee}
                placeholder="0.00"
                disabled={busy}
                onChange={(event) =>
                  setBreakdown((previous) => ({
                    ...previous,
                    garageFee: event.target.value,
                  }))
                }
              />
            </label>

            <label className="pb-modal-input-label">
              <span className="pb-cost-label">
                <Percent size={16} />
                {t.discount} (Rs.)
              </span>

              <input
                type="number"
                min="0"
                step="0.01"
                value={breakdown.discount}
                placeholder="0.00"
                disabled={busy}
                onChange={(event) =>
                  setBreakdown((previous) => ({
                    ...previous,
                    discount: event.target.value,
                  }))
                }
              />
            </label>

            <label className="pb-modal-input-label">
              {t.paymentMethod}

              <select
                value={paymentMethod}
                disabled={busy}
                onChange={(event) =>
                  setPaymentMethod(event.target.value)
                }
              >
                <option value="cash">{t.cash}</option>
                <option value="bank_transfer">
                  {t.bankTransfer}
                </option>
                <option value="card">{t.card}</option>
                <option value="other">{t.other}</option>
              </select>
            </label>

            {paymentMethod === "other" && (
              <label className="pb-modal-input-label">
                {t.otherPayment}

                <input
                  type="text"
                  maxLength={100}
                  value={paymentMethodOther}
                  disabled={busy}
                  onChange={(event) =>
                    setPaymentMethodOther(event.target.value)
                  }
                />
              </label>
            )}

            <div className="pb-price-summary">
              <div className="pb-price-line">
                <span>{t.distance}</span>
                <strong>{distanceKm.toFixed(2)} km</strong>
              </div>

              <div className="pb-price-line">
                <span>{t.ratePerKm}</span>
                <strong>{money(ratePerKm)}</strong>
              </div>

              <div className="pb-price-line">
                <span>{t.travelFee}</span>
                <strong>{money(travelFee)}</strong>
              </div>
              <div className="pb-price-line">
                <span>{distanceKm.toFixed(2)} km × {money(ratePerKm)}</span>
                <strong>{money(travelFee)}</strong>
              </div>

              <div className="pb-price-line">
                <span>{t.garageFee}</span>
                <strong>{money(garageFee)}</strong>
              </div>

              <div className="pb-price-line">
                <span>{t.subtotal}</span>
                <strong>{money(subtotal)}</strong>
              </div>

              <div className="pb-price-line">
                <span>{t.discount}</span>
                <strong>- {money(discount)}</strong>
              </div>

              <div className="pb-price-row">
                <span>{t.totalAmount}</span>
                <strong>{money(Math.max(0, totalAmount))}</strong>
              </div>
            </div>

            <p className="pb-created-date">
              <AlertCircle size={15} />
              {t.priceConfirm}
            </p>

            <label className="pb-modal-input-label">
              <span className="pb-cost-label">
                <Upload size={17} />
                {t.uploadReceipt}
              </span>

              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                disabled={busy}
                onChange={(event) =>
                  setReceipt(event.target.files?.[0] || null)
                }
              />
            </label>

            {receipt && (
              <div className="pb-modal-booking-number">
                <ReceiptText size={16} />
                {receipt.name}
              </div>
            )}
          </div>
        )}

        {validationError && (
          <div className="pb-modal-validation" role="alert">
            <AlertCircle size={16} />
            {validationError}
          </div>
        )}

        <div className="pb-action-modal-buttons">
          <button
            type="button"
            className="pb-modal-cancel"
            onClick={onClose}
            disabled={busy}
          >
            {t.cancel}
          </button>

          <button
            type="button"
            className={`pb-modal-confirm ${
              isReject ? "pb-modal-confirm-danger" : ""
            }`}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? t.submitting : modal.confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

// =========================================
// PROVIDER BOOKINGS PAGE
// =========================================

function ProviderBookings() {
  const language =
    localStorage.getItem("nextgarage_language") || "en";

  const t = translations[language] || translations.en;

  const [bookings, setBookings] = useState([]);

  const [statistics, setStatistics] = useState({
    totalBookings: 0,
    pending: 0,
    accepted: 0,
    in_progress: 0,
    completed: 0,
  });

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState("");
  const [error, setError] = useState("");

  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [vehicleType, setVehicleType] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sort, setSort] = useState("newest");

  const [page, setPage] = useState(1);

  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalBookings: 0,
    hasNextPage: false,
    hasPreviousPage: false,
  });

  const [vehicleTypes, setVehicleTypes] = useState([]);
  const [selectedLocation, setSelectedLocation] = useState(null);

  const [notification, setNotification] = useState(null);
  const [actionModal, setActionModal] = useState(null);
  const [modalValue, setModalValue] = useState("");
  const [validationError, setValidationError] = useState("");

  const [employee, setEmployee] = useState({
    name: "",
    contactNumber: "",
  });

  const [breakdown, setBreakdown] = useState({
    garageFee: "",
    discount: "",
  });

  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [paymentMethodOther, setPaymentMethodOther] = useState("");
  const [receipt, setReceipt] = useState(null);

  // =======================================
  // NOTIFICATIONS
  // =======================================

  const closeNotification = useCallback(() => {
    setNotification(null);
  }, []);

  const notify = useCallback((type, message) => {
    setNotification({
      type,
      message,
      id: Date.now(),
    });
  }, []);

  // =======================================
  // CLOSE MODAL
  // =======================================

  const closeActionModal = useCallback(() => {
    setActionModal(null);
    setModalValue("");
    setValidationError("");

    setEmployee({
      name: "",
      contactNumber: "",
    });

    setBreakdown({
      garageFee: "",
      discount: "",
    });

    setPaymentMethod("cash");
    setPaymentMethodOther("");
    setReceipt(null);
  }, []);

  // =======================================
  // FETCH STATISTICS
  // =======================================

  const fetchStatistics = useCallback(async () => {
    const token = getToken();

    if (!token) return;

    try {
      const response = await axios.get(
        `${API_URL}/provider/bookings/statistics`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (response.data?.success) {
        setStatistics(response.data.statistics || {});
      }
    } catch (err) {
      console.error(
        "Provider booking statistics error:",
        err
      );
    }
  }, []);

  // =======================================
  // FETCH BOOKINGS
  // =======================================

  const fetchBookings = useCallback(async () => {
    const token = getToken();

    if (!token) {
      setError(t.unauthorized);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const params = {
        page,
        limit: 10,
        sort,
      };

      if (status !== "all") params.status = status;
      if (search.trim()) params.search = search.trim();
      if (vehicleType) params.vehicleType = vehicleType;
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const response = await axios.get(
        `${API_URL}/provider/bookings`,
        {
          params,
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!response.data?.success) {
        throw new Error(
          response.data?.message || t.error
        );
      }

      const fetchedBookings = response.data.bookings || [];

      setBookings(fetchedBookings);

      setPagination(
        response.data.pagination || {
          currentPage: 1,
          totalPages: 1,
          totalBookings: fetchedBookings.length,
          hasNextPage: false,
          hasPreviousPage: false,
        }
      );

      const types = fetchedBookings
        .map((booking) => booking.vehicleType)
        .filter(Boolean);

      setVehicleTypes((previous) => [
        ...new Set([...previous, ...types]),
      ]);
    } catch (err) {
      console.error("Provider bookings error:", err);

      setError(
        err.response?.status === 401
          ? t.unauthorized
          : err.response?.data?.message ||
              err.message ||
              t.error
      );

      setBookings([]);
    } finally {
      setLoading(false);
    }
  }, [
    page,
    status,
    search,
    vehicleType,
    startDate,
    endDate,
    sort,
    t.error,
    t.unauthorized,
  ]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  useEffect(() => {
    fetchStatistics();
  }, [fetchStatistics]);

  const resetPage = () => setPage(1);

  // =======================================
  // API ACTIONS
  // =======================================

  const performAction = async (
    booking,
    action,
    extraData = {}
  ) => {
    const token = getToken();

    if (!token) {
      notify("error", t.unauthorized);
      closeActionModal();
      return;
    }

    setActionLoading(`${booking._id}-${action}`);

    try {
      const config = {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      };

      let requestData = extraData;

      // -----------------------------------
      // FINAL BILL - MULTIPART FORM DATA
      // -----------------------------------

      if (action === "submit-price") {
        const formData = new FormData();

        formData.append(
          "garageFee",
          String(extraData.garageFee)
        );

        formData.append(
          "discount",
          String(extraData.discount)
        );

        // Send the same calculated travel fee shown in the bill preview.
        formData.append(
          "travelFee",
          String(extraData.travelFee)
        );

        formData.append(
          "distanceKm",
          String(extraData.distanceKm)
        );

        formData.append(
          "ratePerKm",
          String(extraData.ratePerKm)
        );

        formData.append(
          "paymentMethod",
          extraData.paymentMethod
        );

        if (
          extraData.paymentMethod === "other" &&
          extraData.paymentMethodOther
        ) {
          formData.append(
            "paymentMethodOther",
            extraData.paymentMethodOther
          );
        }

        formData.append("receipt", receipt);

        requestData = formData;

        // Do not manually set Content-Type.
        // Axios/browser must set the multipart boundary.
      }

      await axios.patch(
        `${API_URL}/provider/bookings/${booking._id}/${action}`,
        requestData,
        config
      );

      const messages = {
        accept: t.acceptSuccess,
        reject: t.rejectSuccess,
        start: t.startSuccess,
        finish: t.finishSuccess,
        "submit-price": t.priceSuccess,
      };

      closeActionModal();

      notify(
        "success",
        messages[action] || t.success
      );

      await Promise.all([
        fetchBookings(),
        fetchStatistics(),
      ]);
    } catch (err) {
      console.error(`Booking ${action} error:`, err);

      notify(
        "error",
        err.response?.data?.message || t.error
      );
    } finally {
      setActionLoading("");
    }
  };

  // =======================================
  // OPEN ACTION MODAL
  // =======================================

  const openActionModal = (booking, action) => {
    const configs = {
      accept: {
        title: t.acceptTitle,
        message: t.acceptConfirm,
        confirmText: t.yesAccept,
      },

      reject: {
        title: t.rejectTitle,
        message: t.rejectConfirm,
        confirmText: t.yesReject,
      },

      start: {
        title: t.startTitle,
        message: t.startConfirm,
        confirmText: t.yesStart,
      },

      finish: {
        title: t.finishTitle,
        message: t.finishConfirm,
        confirmText: t.yesFinish,
      },

      "submit-price": {
        title: t.priceTitle,
        message: t.priceConfirm,
        confirmText:
          booking.status === "price_disputed"
            ? t.revisedBill
            : t.submitPrice,
      },
    };

    setModalValue("");
    setValidationError("");
    setReceipt(null);

    setEmployee({
      name: "",
      contactNumber: "",
    });

    // For disputed bills, prefill the previous bill values.
    if (action === "submit-price") {
      const billing = booking.billing || {};

      setBreakdown({
        garageFee:
          billing.garageFee != null
            ? String(billing.garageFee)
            : "",
        discount:
          billing.discount != null
            ? String(billing.discount)
            : "",
      });

      setPaymentMethod(
        billing.paymentMethod || "cash"
      );

      setPaymentMethodOther(
        billing.paymentMethodOther || ""
      );
    } else {
      setBreakdown({
        garageFee: "",
        discount: "",
      });

      setPaymentMethod("cash");
      setPaymentMethodOther("");
    }

    setActionModal({
      booking,
      action,
      ...configs[action],
    });
  };

  // =======================================
  // VALIDATE AND CONFIRM
  // =======================================

  const handleConfirmAction = async () => {
    if (!actionModal || actionLoading) return;

    const { booking, action } = actionModal;

    let extraData = {};

    setValidationError("");

    // -----------------------------------
    // ACCEPT VALIDATION
    // -----------------------------------

    if (action === "accept") {
      const employeeName = employee.name.trim();

      const employeeContactNumber =
        employee.contactNumber.trim();

      if (
        employeeName.length < 2 ||
        employeeName.length > 100
      ) {
        setValidationError(t.employeeName);
        return;
      }

      if (
        !/^[+]?[\d\s()-]{7,20}$/.test(
          employeeContactNumber
        )
      ) {
        setValidationError(t.employeeContact);
        return;
      }

      extraData = {
        employeeName,
        employeeContactNumber,
      };
    }

    // -----------------------------------
    // REJECT
    // -----------------------------------

    if (action === "reject") {
      extraData = {
        reason: modalValue.trim(),
      };
    }

    // -----------------------------------
    // FINAL BILL VALIDATION
    // -----------------------------------

    if (action === "submit-price") {
      // Ensure service has been finished first.
      if (booking.jobStage !== "finished") {
        setValidationError(t.finishFirst);
        return;
      }

      const garageFee = Number(breakdown.garageFee);

      const discount =
        breakdown.discount.trim() === ""
          ? 0
          : Number(breakdown.discount);

      if (
        breakdown.garageFee.trim() === "" ||
        !Number.isFinite(garageFee) ||
        garageFee < 0
      ) {
        setValidationError(t.invalidPrice);
        return;
      }

      if (
        !Number.isFinite(discount) ||
        discount < 0
      ) {
        setValidationError(t.invalidDiscount);
        return;
      }

      const billing = booking.billing || {};
      const distanceKm = Number(billing.distanceKm || 0);
      const ratePerKm = Number(billing.ratePerKm || 0);
      const hasDistanceRate =
        billing.distanceKm != null && billing.ratePerKm != null;
      const travelFee = hasDistanceRate
        ? Math.round(distanceKm * ratePerKm * 100) / 100
        : Number(billing.travelFee || 0);
      const subtotal =
        Math.round((travelFee + garageFee) * 100) / 100;

      if (discount > subtotal) {
        setValidationError(t.discountTooHigh);
        return;
      }

      if (!receipt) {
        setValidationError(t.receiptRequired);
        return;
      }

      const allowedTypes = [
        "application/pdf",
        "image/jpeg",
        "image/png",
      ];

      if (
        !allowedTypes.includes(receipt.type) ||
        !/\.(pdf|jpe?g|png)$/i.test(receipt.name)
      ) {
        setValidationError(t.receiptType);
        return;
      }

      if (receipt.size > 5 * 1024 * 1024) {
        setValidationError(t.receiptSize);
        return;
      }

      if (
        paymentMethod === "other" &&
        !paymentMethodOther.trim()
      ) {
        setValidationError(t.otherPayment);
        return;
      }

      extraData = {
        garageFee,
        discount,
        // Keep API values identical to the live preview calculation.
        travelFee,
        distanceKm,
        ratePerKm,
        paymentMethod,
        paymentMethodOther:
          paymentMethod === "other"
            ? paymentMethodOther.trim()
            : "",
      };
    }

    await performAction(
      booking,
      action,
      extraData
    );
  };

  // =======================================
  // BOOKING ACTION BUTTONS
  // =======================================

  const renderActions = (booking) => {
    const busy = (action) =>
      actionLoading === `${booking._id}-${action}`;

    const jobFinished =
      booking.jobStage === "finished";

    return (
      <div className="pb-action-buttons">
        {/* PENDING */}

        {booking.status === "pending" && (
          <>
            <button
              type="button"
              className="pb-btn pb-btn-accept"
              disabled={Boolean(actionLoading)}
              onClick={() =>
                openActionModal(booking, "accept")
              }
            >
              <CheckCircle2 size={16} />
              {busy("accept") ? "..." : t.accept}
            </button>

            <button
              type="button"
              className="pb-btn pb-btn-reject"
              disabled={Boolean(actionLoading)}
              onClick={() =>
                openActionModal(booking, "reject")
              }
            >
              <XCircle size={16} />
              {busy("reject") ? "..." : t.reject}
            </button>
          </>
        )}

        {/* ACCEPTED - START SERVICE */}

        {booking.status === "accepted" && (
          <button
            type="button"
            className="pb-btn pb-btn-primary"
            disabled={Boolean(actionLoading)}
            onClick={() =>
              openActionModal(booking, "start")
            }
          >
            <PlayCircle size={16} />
            {busy("start") ? "..." : t.start}
          </button>
        )}

        {/* IN PROGRESS - FINISH SERVICE */}

        {booking.status === "in_progress" &&
          !jobFinished && (
            <button
              type="button"
              className="pb-btn pb-btn-primary"
              disabled={Boolean(actionLoading)}
              onClick={() =>
                openActionModal(booking, "finish")
              }
            >
              <CheckCircle2 size={16} />
              {busy("finish") ? "..." : t.finish}
            </button>
          )}

        {/* IN PROGRESS + FINISHED - SUBMIT BILL */}

        {booking.status === "in_progress" &&
          jobFinished && (
            <button
              type="button"
              className="pb-btn pb-btn-primary"
              disabled={Boolean(actionLoading)}
              onClick={() =>
                openActionModal(
                  booking,
                  "submit-price"
                )
              }
            >
              <ReceiptText size={16} />
              {busy("submit-price")
                ? "..."
                : t.submitPrice}
            </button>
          )}

        {/* DISPUTED - RESUBMIT BILL */}

        {booking.status === "price_disputed" && (
          <button
            type="button"
            className="pb-btn pb-btn-primary"
            disabled={
              Boolean(actionLoading) || !jobFinished
            }
            onClick={() =>
              openActionModal(
                booking,
                "submit-price"
              )
            }
          >
            <ReceiptText size={16} />
            {busy("submit-price")
              ? "..."
              : t.revisedBill}
          </button>
        )}

        {/* WAITING FOR CUSTOMER */}

        {booking.status ===
          "awaiting_price_confirmation" && (
          <span className="pb-created-date">
            <Clock size={15} />
            {t.waiting}
          </span>
        )}

        {/* COMPLETED - CUSTOMER CONFIRMED */}

        {booking.status === "completed" && (
          <span className="pb-created-date">
            <CheckCircle2 size={15} />
            {t.completedInfo}
          </span>
        )}
      </div>
    );
  };

  // =======================================
  // LOCATION
  // =======================================

  const openLocation = (booking) => {
    const coordinates =
      booking.customerLocation?.coordinates;

    if (
      !Array.isArray(coordinates) ||
      coordinates.length !== 2
    ) {
      return;
    }

    const [longitude, latitude] = coordinates;

    if (
      longitude == null ||
      latitude == null ||
      !Number.isFinite(Number(longitude)) ||
      !Number.isFinite(Number(latitude))
    ) {
      return;
    }

    setSelectedLocation({
      longitude,
      latitude,
      address:
        booking.locationAddress || t.noAddress,
      bookingNumber: booking.bookingNumber,
    });
  };

  // =======================================
  // STATISTICS CARDS
  // =======================================

  const statisticCards = [
    {
      label: t.total,
      value: statistics.totalBookings || 0,
      icon: ClipboardList,
      color: "navy",
    },
    {
      label: t.pending,
      value: statistics.pending || 0,
      icon: Clock,
      color: "gold",
    },
    {
      label: t.accepted,
      value: statistics.accepted || 0,
      icon: CheckCircle2,
      color: "lime",
    },
    {
      label: t.inProgress,
      value: statistics.in_progress || 0,
      icon: Wrench,
      color: "blue",
    },
    {
      label: t.completed,
      value: statistics.completed || 0,
      icon: CheckCircle2,
      color: "green",
    },
  ];

  // =======================================
  // RENDER
  // =======================================

  return (
    <DashboardLayout
      role="provider"
      pageTitle={t.title}
    >
      <div className="provider-bookings-page">
        {/* PAGE HEADER */}

        <div className="pb-page-header">
          <div>
            <h1>{t.title}</h1>
            <p>{t.subtitle}</p>
          </div>

          <button
            type="button"
            className="pb-refresh-button"
            onClick={() => {
              fetchBookings();
              fetchStatistics();
            }}
            disabled={loading}
          >
            <RefreshCw
              size={17}
              className={loading ? "pb-spin" : ""}
            />
            {t.refresh}
          </button>
        </div>

        {/* STATISTICS */}

        <div className="pb-statistics-grid">
          {statisticCards.map((item) => {
            const Icon = item.icon;

            return (
              <div
                className={`pb-stat-card pb-stat-${item.color}`}
                key={item.label}
              >
                <div className="pb-stat-icon">
                  <Icon size={21} />
                </div>

                <div>
                  <p>{item.label}</p>
                  <h2>{item.value}</h2>
                </div>
              </div>
            );
          })}
        </div>

        {/* FILTERS */}

        <div className="pb-filter-card">
          <div className="pb-filter-heading">
            <h3>{t.filterStatus}</h3>
          </div>

          <div className="pb-status-tabs">
            {STATUS_LIST.map((item) => (
              <button
                type="button"
                key={item}
                className={
                  status === item ? "active" : ""
                }
                onClick={() => {
                  setStatus(item);
                  resetPage();
                }}
              >
                {item === "all"
                  ? t.all
                  : formatStatus(item, t)}
              </button>
            ))}
          </div>

          <div className="pb-filter-grid">
            <div className="pb-search-field">
              <Search size={18} />

              <input
                type="text"
                value={search}
                placeholder={t.search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  resetPage();
                }}
              />
            </div>

            <select
              value={vehicleType}
              aria-label={t.vehicle}
              onChange={(event) => {
                setVehicleType(event.target.value);
                resetPage();
              }}
            >
              <option value="">
                {t.allVehicles}
              </option>

              {vehicleTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>

            <input
              type="date"
              value={startDate}
              aria-label={t.from}
              title={t.from}
              onChange={(event) => {
                setStartDate(event.target.value);
                resetPage();
              }}
            />

            <input
              type="date"
              value={endDate}
              aria-label={t.to}
              title={t.to}
              onChange={(event) => {
                setEndDate(event.target.value);
                resetPage();
              }}
            />

            <select
              value={sort}
              onChange={(event) => {
                setSort(event.target.value);
                resetPage();
              }}
            >
              <option value="newest">
                {t.newest}
              </option>

              <option value="oldest">
                {t.oldest}
              </option>
            </select>
          </div>
        </div>

        {/* ERROR */}

        {error && (
          <div
            className="pb-alert pb-alert-error"
            role="alert"
          >
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        {/* RESULTS HEADING */}

        <div className="pb-results-heading">
          <h3>{t.all}</h3>

          <span>
            {pagination.totalBookings || 0} {t.results}
          </span>
        </div>

        {/* LOADING / EMPTY / BOOKINGS */}

        {loading ? (
          <div className="pb-loading">
            <div className="pb-loader" />
            <p>{t.loading}</p>
          </div>
        ) : bookings.length === 0 ? (
          <div className="pb-empty-state">
            <div className="pb-empty-icon">
              <ClipboardList size={35} />
            </div>

            <h3>{t.noBookings}</h3>
            <p>{t.noBookingsDesc}</p>
          </div>
        ) : (
          <div className="pb-bookings-list">
            {bookings.map((booking) => {
              const employeeDetails =
                getEmployee(booking);

              const billing =
                getBreakdown(booking);

              return (
                <article
                  className="pb-booking-card"
                  key={booking._id}
                >
                  {/* BOOKING HEADER */}

                  <div className="pb-booking-top">
                    <div>
                      <span className="pb-booking-label">
                        {t.bookingNumber}
                      </span>

                      <h3>{booking.bookingNumber}</h3>
                    </div>

                    <span
                      className={`pb-status-badge pb-status-${booking.status}`}
                    >
                      {formatStatus(
                        booking.status,
                        t
                      )}
                    </span>
                  </div>

                  {/* BOOKING DETAILS */}

                  <div className="pb-booking-info-grid">
                    <div className="pb-info-item">
                      <UserRound size={17} />

                      <div>
                        <small>{t.customer}</small>

                        <strong>
                          {booking.customerName || "—"}
                        </strong>
                      </div>
                    </div>

                    <div className="pb-info-item">
                      <Phone size={17} />

                      <div>
                        <small>{t.phone}</small>

                        <strong>
                          {booking.customerPhone || "—"}
                        </strong>
                      </div>
                    </div>

                    <div className="pb-info-item">
                      <Car size={17} />

                      <div>
                        <small>{t.vehicle}</small>

                        <strong>
                          {booking.vehicleType || "—"}
                        </strong>
                      </div>
                    </div>

                    <div className="pb-info-item">
                      <CalendarDays size={17} />

                      <div>
                        <small>{t.date}</small>

                        <strong>
                          {formatDate(
                            booking.createdAt,
                            language
                          )}
                        </strong>
                      </div>
                    </div>

                    <div className="pb-info-item">
                      <Wrench size={17} />

                      <div>
                        <small>{t.service}</small>

                        <strong>
                          {booking.service?.serviceName ||
                            "—"}
                        </strong>
                      </div>
                    </div>

                    <div className="pb-info-item">
                      <Car size={17} />

                      <div>
                        <small>{t.vehicleNumber}</small>

                        <strong>
                          {booking.vehicleNumber || "—"}
                        </strong>
                      </div>
                    </div>

                    <div className="pb-info-item">
                      <BadgeCheck size={17} />

                      <div>
                        <small>{t.employee}</small>

                        <strong>
                          {employeeDetails.name ||
                            t.unassigned}
                        </strong>
                      </div>
                    </div>

                    <div className="pb-info-item">
                      <Phone size={17} />

                      <div>
                        <small>{t.employeePhone}</small>

                        <strong>
                          {employeeDetails.contact ? (
                            <a
                              href={`tel:${employeeDetails.contact}`}
                            >
                              {employeeDetails.contact}
                            </a>
                          ) : (
                            "—"
                          )}
                        </strong>
                      </div>
                    </div>

                    <div className="pb-info-item pb-info-full">
                      <ClipboardList size={17} />

                      <div>
                        <small>{t.issue}</small>

                        <strong>
                          {booking.issueDescription || "—"}
                        </strong>
                      </div>
                    </div>

                    <div className="pb-info-item pb-info-full">
                      <MapPin size={17} />

                      <div>
                        <small>{t.location}</small>

                        <strong>
                          {booking.locationAddress ||
                            t.noAddress}
                        </strong>

                        {booking.customerLocation
                          ?.coordinates?.length === 2 && (
                          <button
                            type="button"
                            className="pb-map-link"
                            onClick={() =>
                              openLocation(booking)
                            }
                          >
                            <MapPin size={14} />
                            {t.viewMap}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* CUSTOMER DISPUTE */}

                  {booking.status === "price_disputed" &&
                    booking.priceDisputeReason && (
                      <div className="pb-alert pb-alert-error">
                        <AlertCircle size={17} />

                        <span>
                          {t.disputeReason}:{" "}
                          {booking.priceDisputeReason}
                        </span>
                      </div>
                    )}

                  {/* SERVICE FINISHED */}

                  {booking.status === "in_progress" &&
                    booking.jobStage === "finished" && (
                      <div className="pb-created-date">
                        <CheckCircle2 size={15} />
                        {t.jobFinished}
                      </div>
                    )}

                  {/* PRICE BREAKDOWN */}

                  <PriceBreakdown
                    booking={booking}
                    t={t}
                  />

                  {/* RECEIPT */}

                  {billing.billImageUrl && (
                    <div className="pb-price-row">
                      <span>{t.receipt}</span>

                      <a
                        href={getFileUrl(
                          billing.billImageUrl
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="pb-map-link"
                      >
                        <ReceiptText size={16} />
                        {t.viewReceipt}
                        <ExternalLink size={14} />
                      </a>
                    </div>
                  )}

                  {/* BOOKING FOOTER */}

                  <div className="pb-booking-footer">
                    <span className="pb-created-date">
                      <Clock size={15} />

                      {formatDate(
                        booking.createdAt,
                        language
                      )}
                    </span>

                    {renderActions(booking)}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* PAGINATION */}

        {!loading && bookings.length > 0 && (
          <div className="pb-pagination">
            <button
              type="button"
              disabled={!pagination.hasPreviousPage}
              onClick={() =>
                setPage((current) =>
                  Math.max(1, current - 1)
                )
              }
            >
              <ChevronLeft size={17} />
              {t.previous}
            </button>

            <span>
              {t.page} {pagination.currentPage} {t.of}{" "}
              {pagination.totalPages}
            </span>

            <button
              type="button"
              disabled={!pagination.hasNextPage}
              onClick={() =>
                setPage((current) => current + 1)
              }
            >
              {t.next}
              <ChevronRight size={17} />
            </button>
          </div>
        )}
      </div>

      {/* ACTION MODAL */}

      <BookingActionModal
        modal={actionModal}
        value={modalValue}
        setValue={(value) => {
          setModalValue(value);
          setValidationError("");
        }}
        employee={employee}
        setEmployee={setEmployee}
        breakdown={breakdown}
        setBreakdown={(updater) => {
          setBreakdown(updater);
          setValidationError("");
        }}
        paymentMethod={paymentMethod}
        setPaymentMethod={(value) => {
          setPaymentMethod(value);
          setValidationError("");
        }}
        paymentMethodOther={paymentMethodOther}
        setPaymentMethodOther={(value) => {
          setPaymentMethodOther(value);
          setValidationError("");
        }}
        receipt={receipt}
        setReceipt={(file) => {
          setReceipt(file);
          setValidationError("");
        }}
        validationError={validationError}
        onClose={closeActionModal}
        onConfirm={handleConfirmAction}
        busy={Boolean(actionLoading)}
        t={t}
      />

      {/* TOAST */}

      <BookingToast
        notification={notification}
        onClose={closeNotification}
        t={t}
      />

      {/* GOOGLE MAP MODAL */}

      {selectedLocation && (
        <div
          className="pb-map-modal-overlay"
          onClick={() => setSelectedLocation(null)}
        >
          <div
            className="pb-map-modal"
            role="dialog"
            aria-modal="true"
            aria-label={t.mapTitle}
            onClick={(event) =>
              event.stopPropagation()
            }
          >
            <div className="pb-map-modal-header">
              <div>
                <h2>
                  <MapPin size={21} />
                  {t.mapTitle}
                </h2>

                <p>
                  {selectedLocation.bookingNumber}
                </p>
              </div>

              <button
                type="button"
                className="pb-map-close"
                onClick={() =>
                  setSelectedLocation(null)
                }
                aria-label={t.close}
              >
                <X size={22} />
              </button>
            </div>

            <div className="pb-map-address">
              <MapPin size={17} />

              <span>
                {selectedLocation.address}
              </span>
            </div>

            <div className="pb-map-frame-container">
              <iframe
                title={t.mapTitle}
                src={`https://www.google.com/maps?q=${selectedLocation.latitude},${selectedLocation.longitude}&output=embed`}
                width="100%"
                height="100%"
                style={{ border: 0 }}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
            </div>

            <div className="pb-map-modal-footer">
              <a
                href={`https://www.google.com/maps?q=${selectedLocation.latitude},${selectedLocation.longitude}`}
                target="_blank"
                rel="noopener noreferrer"
                className="pb-open-google-maps"
              >
                <ExternalLink size={16} />
                {t.openGoogleMaps}
              </a>

              <button
                type="button"
                className="pb-map-close-button"
                onClick={() =>
                  setSelectedLocation(null)
                }
              >
                {t.close}
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

export default ProviderBookings;