
import { useCallback, useEffect, useMemo, useState } from "react";
import {
    CreditCard,
    Receipt,
    Download,
    RefreshCw,
    CheckCircle2,
    AlertCircle,
    Clock,
    FileText,
    X,
    Wallet,
    Wrench,
    ListFilter,
    Eye,
    ExternalLink
} from "lucide-react";

import DashboardLayout from "../components/dashboard/DashboardLayout";
import "./CustomerPayments.css";

const API_URL = (
    import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");

const API_ORIGIN = API_URL.replace(/\/api\/?$/, "");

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

const extractBookings = (data) => {
    if (Array.isArray(data)) return data;

    return [
        data?.bookings,
        data?.data?.bookings,
        data?.data,
        data?.results
    ].find(Array.isArray) || [];
};

const normalizeStatus = (status) =>
    String(status || "")
        .trim()
        .toLowerCase()
        .replace(/[\s-]+/g, "_");

const resolveAssetUrl = (filePath) => {
    if (!filePath) return "";

    if (/^https?:\/\//i.test(filePath)) {
        return filePath;
    }

    return `${API_ORIGIN}${filePath.startsWith("/") ? "" : "/"}${filePath}`;
};

const formatCurrency = (amount) => {
    const value = Number(amount || 0);

    return `LKR ${value.toLocaleString("en-LK", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    })}`;
};

const IN_PROGRESS_STATUSES = [
    "pending",
    "accepted",
    "provider_accepted",
    "assigned",
    "employee_assigned",
    "provider_assigned",
    "confirmed",
    "in_progress",
    "service_started",
    "on_the_way",
    "provider_on_the_way",
    "employee_on_the_way",
    "waiting_for_provider",
    "waiting_for_employee"
];

const getPaymentCategory = (booking) => {
    const status = normalizeStatus(booking.status);

    if (status === "completed") return "completed";
    if (status === "price_disputed") return "disputed";
    if (status === "awaiting_price_confirmation") return "pending";

    if (IN_PROGRESS_STATUSES.includes(status)) {
        return "in_progress";
    }

    return "other";
};

function CustomerPayments() {
    const [bookings, setBookings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");

    const [activeFilter, setActiveFilter] = useState("all");

    const [selectedBooking, setSelectedBooking] = useState(null);
    const [disputeReason, setDisputeReason] = useState("");
    const [showDisputeModal, setShowDisputeModal] = useState(false);

    // Receipt preview modal
    const [selectedReceipt, setSelectedReceipt] = useState(null);

    const [actionLoading, setActionLoading] = useState(false);

    const language =
        localStorage.getItem("nextgarage_language") === "si"
            ? "si"
            : "en";

    const isSi = language === "si";

    const t = {
        title: isSi ? "ගෙවීම්" : "Payments",
        subtitle: isSi
            ? "ඔබගේ සියලුම බිල්පත් සහ ගෙවීම් විස්තර මෙතැනින් බලන්න."
            : "View your bills, receipts and payment details here.",

        refresh: isSi ? "නැවත ලබාගන්න" : "Refresh",
        loading: isSi ? "ගෙවීම් ලබාගනිමින්..." : "Loading payments...",
        error: isSi ? "දත්ත ලබාගැනීමට නොහැකි විය." : "Unable to load payment details.",
        retry: isSi ? "නැවත උත්සාහ කරන්න" : "Try Again",

        empty: isSi ? "ගෙවීම් වාර්තා නොමැත" : "No payment records found",
        emptyDesc: isSi
            ? "ඔබගේ බිල්පත් මෙහි පෙන්වනු ඇත."
            : "Your booking bills will appear here.",

        noFilterResults: isSi
            ? "මෙම කාණ්ඩයට අදාළ වෙන්කිරීම් නොමැත."
            : "No bookings found in this category.",

        all: isSi ? "සියල්ල" : "All",
        inProgress: isSi ? "ක්‍රියාත්මකයි" : "In Progress",
        pending: isSi ? "තහවුරු කිරීමට නියමිතයි" : "Pending",
        completed: isSi ? "සම්පූර්ණයි" : "Completed",
        disputed: isSi ? "විරෝධතා" : "Disputed",

        date: isSi ? "දිනය" : "Date",
        bill: isSi ? "බිල්පත් විස්තර" : "Bill Details",
        receipt: isSi ? "රිසිට්පත" : "Receipt",
        viewReceipt: isSi ? "රිසිට්පත බලන්න" : "View Receipt",
        download: isSi ? "බාගත කරන්න" : "Download Receipt",
        openNewTab: isSi ? "වෙනත් Tab එකක විවෘත කරන්න" : "Open in New Tab",
        close: isSi ? "වසන්න" : "Close",

        roadDistance: isSi ? "මාර්ග දුර" : "Road Distance",
        travelFee: isSi ? "ගමන් ගාස්තුව" : "Travel Fee",
        garageFee: isSi ? "ගරාජ් ගාස්තුව" : "Garage Fee",
        discount: isSi ? "වට්ටම" : "Discount",
        subtotal: isSi ? "උප එකතුව" : "Subtotal",
        total: isSi ? "මුළු මුදල" : "Total Amount",
        paymentMethod: isSi ? "ගෙවීම් ක්‍රමය" : "Payment Method",

        confirm: isSi ? "මිල තහවුරු කරන්න" : "Confirm Price",
        dispute: isSi ? "විරෝධතාවක් ඉදිරිපත් කරන්න" : "Dispute Price",

        confirmDesc: isSi
            ? "ඔබ මෙම බිල්පත තහවුරු කළ පසු වෙන්කිරීම සම්පූර්ණ වේ."
            : "Confirming this bill will complete the booking.",

        cancel: isSi ? "අවලංගු කරන්න" : "Cancel",
        disputeTitle: isSi ? "මිල සම්බන්ධ විරෝධතාව" : "Dispute Payment",
        reason: isSi ? "විරෝධතාවයට හේතුව සඳහන් කරන්න" : "Enter your reason",
        submit: isSi ? "ඉදිරිපත් කරන්න" : "Submit Dispute",

        confirmSuccess: isSi
            ? "බිල්පත සාර්ථකව තහවුරු කරන ලදී."
            : "Bill confirmed successfully.",

        disputeSuccess: isSi
            ? "විරෝධතාව සාර්ථකව ඉදිරිපත් කරන ලදී."
            : "Dispute submitted successfully.",

        actionError: isSi
            ? "ක්‍රියාවලිය සම්පූර්ණ කිරීමට නොහැකි විය."
            : "Unable to complete this action.",

        noReceipt: isSi ? "රිසිට්පතක් එක් කර නොමැත." : "No receipt uploaded.",
        noBill: isSi ? "බිල්පත් විස්තර නොමැත." : "Bill details are not available.",
        processing: isSi ? "සකසමින්..." : "Processing...",

        awaiting: isSi ? "මිල තහවුරු කිරීමට නියමිතයි" : "Awaiting Price Confirmation",
        inProgressStatus: isSi ? "සේවාව ක්‍රියාත්මකයි" : "Service In Progress",
        disputedStatus: isSi ? "විරෝධතාව ඉදිරිපත් කර ඇත" : "Price Disputed",
        completedStatus: isSi ? "සම්පූර්ණයි" : "Completed"
    };

    // =========================================
    // FETCH CUSTOMER BOOKINGS
    // =========================================

    const fetchPayments = useCallback(async (showRefresh = false) => {
        const token = getToken();
        const phone = getCustomerPhone();

        if (!token) {
            setError(
                isSi
                    ? "කරුණාකර නැවත Login වන්න."
                    : "Please log in again."
            );

            setLoading(false);
            setRefreshing(false);
            return;
        }

        if (showRefresh) {
            setRefreshing(true);
        } else {
            setLoading(true);
        }

        setError("");

        try {
            const response = await fetch(
                `${API_URL}/customer/bookings/my-bookings`,
                {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "x-customer-phone": phone
                    }
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data?.message ||
                    data?.error ||
                    "Failed to load payments."
                );
            }

            const allBookings = extractBookings(data);

            const paymentBookings = allBookings.filter((booking) => {
                const status = normalizeStatus(booking.status);
                const billing = booking.billing || {};

                const hasBill =
                    billing.total !== undefined &&
                    billing.total !== null;

                const hasReceipt = Boolean(billing.billImageUrl);

                const hasPaymentStatus = [
                    "awaiting_price_confirmation",
                    "price_disputed",
                    "completed"
                ].includes(status);

                const isInProgress = IN_PROGRESS_STATUSES.includes(status);

                return (
                    hasBill ||
                    hasReceipt ||
                    hasPaymentStatus ||
                    isInProgress
                );
            });

            setBookings(paymentBookings);
        } catch (err) {
            console.error("Customer payments loading error:", err);
            setError(err.message || t.error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [isSi]);

    useEffect(() => {
        fetchPayments();
    }, [fetchPayments]);

    // =========================================
    // FILTER BOOKINGS
    // =========================================

    const filteredBookings = useMemo(() => {
        if (activeFilter === "all") {
            return bookings;
        }

        return bookings.filter(
            (booking) => getPaymentCategory(booking) === activeFilter
        );
    }, [bookings, activeFilter]);

    const filterCounts = useMemo(() => {
        const counts = {
            all: bookings.length,
            in_progress: 0,
            pending: 0,
            completed: 0,
            disputed: 0
        };

        bookings.forEach((booking) => {
            const category = getPaymentCategory(booking);

            if (counts[category] !== undefined) {
                counts[category] += 1;
            }
        });

        return counts;
    }, [bookings]);

    const filterButtons = [
        { id: "all", label: t.all, icon: ListFilter },
        { id: "in_progress", label: t.inProgress, icon: Wrench },
        { id: "pending", label: t.pending, icon: Clock },
        { id: "completed", label: t.completed, icon: CheckCircle2 },
        { id: "disputed", label: t.disputed, icon: AlertCircle }
    ];

    // =========================================
    // CONFIRM PRICE
    // =========================================

    const handleConfirmPrice = async (booking) => {
        if (!window.confirm(t.confirmDesc)) return;

        const token = getToken();

        setActionLoading(true);

        try {
            const response = await fetch(
                `${API_URL}/customer/bookings/confirm-price`,
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                        "x-customer-phone": getCustomerPhone()
                    },
                    body: JSON.stringify({
                        bookingNumber: booking.bookingNumber
                    })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data?.message || data?.error || t.actionError
                );
            }

            window.alert(t.confirmSuccess);
            await fetchPayments(true);
        } catch (err) {
            console.error("Price confirmation error:", err);
            window.alert(err.message || t.actionError);
        } finally {
            setActionLoading(false);
        }
    };

    // =========================================
    // DISPUTE PRICE
    // =========================================

    const openDisputeModal = (booking) => {
        setSelectedBooking(booking);
        setDisputeReason("");
        setShowDisputeModal(true);
    };

    const handleSubmitDispute = async (event) => {
        event.preventDefault();

        if (!selectedBooking || !disputeReason.trim()) return;

        const token = getToken();

        setActionLoading(true);

        try {
            const response = await fetch(
                `${API_URL}/customer/bookings/dispute-price`,
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                        "x-customer-phone": getCustomerPhone()
                    },
                    body: JSON.stringify({
                        bookingNumber: selectedBooking.bookingNumber,
                        reason: disputeReason.trim()
                    })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data?.message || data?.error || t.actionError
                );
            }

            setShowDisputeModal(false);
            setSelectedBooking(null);
            setDisputeReason("");

            window.alert(t.disputeSuccess);
            await fetchPayments(true);
        } catch (err) {
            console.error("Price dispute error:", err);
            window.alert(err.message || t.actionError);
        } finally {
            setActionLoading(false);
        }
    };

    // =========================================
    // RECEIPT PREVIEW
    // =========================================

    const openReceiptPreview = (filePath, bookingNumber) => {
        if (!filePath) {
            window.alert(t.noReceipt);
            return;
        }

        setSelectedReceipt({
            url: resolveAssetUrl(filePath),
            type: getReceiptType(filePath),
            bookingNumber
        });
    };

    const closeReceiptPreview = () => {
        setSelectedReceipt(null);
    };

    const handleDownloadReceipt = async (filePath, bookingNumber) => {
        if (!filePath) {
            window.alert(t.noReceipt);
            return;
        }

        try {
            const url = resolveAssetUrl(filePath);
            const response = await fetch(url);

            if (!response.ok) {
                throw new Error("Unable to download receipt.");
            }

            const blob = await response.blob();
            const objectUrl = window.URL.createObjectURL(blob);

            const link = document.createElement("a");
            link.href = objectUrl;
            link.download = `NextGarageLK-Receipt-${bookingNumber || "booking"}`;

            document.body.appendChild(link);
            link.click();
            link.remove();

            window.URL.revokeObjectURL(objectUrl);
        } catch (err) {
            console.error("Receipt download error:", err);

            window.open(
                resolveAssetUrl(filePath),
                "_blank",
                "noopener,noreferrer"
            );
        }
    };

    // =========================================
    // HELPER FUNCTIONS
    // =========================================

    const getBookingDate = (booking) => {
        const date =
            booking.createdAt ||
            booking.bookingDate ||
            booking.date;

        if (!date) return "-";

        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) return "-";

        return parsedDate.toLocaleDateString(
            isSi ? "si-LK" : "en-LK",
            {
                year: "numeric",
                month: "short",
                day: "numeric"
            }
        );
    };

    const getStatusClass = (booking) => {
        const category = getPaymentCategory(booking);

        if (category === "completed") return "payment-status-completed";
        if (category === "disputed") return "payment-status-disputed";
        if (category === "in_progress") return "payment-status-progress";

        return "payment-status-pending";
    };

    const getStatusLabel = (booking) => {
        const category = getPaymentCategory(booking);

        if (category === "completed") return t.completedStatus;
        if (category === "disputed") return t.disputedStatus;
        if (category === "pending") return t.awaiting;
        if (category === "in_progress") return t.inProgressStatus;

        return normalizeStatus(booking.status).replace(/_/g, " ");
    };

    const getReceiptType = (filePath) => {
        const path = String(filePath || "").toLowerCase();

        return path.split("?")[0].endsWith(".pdf") ? "pdf" : "image";
    };

    // =========================================
    // PAGE UI
    // =========================================

    return (
        <DashboardLayout role="customer" pageTitle={t.title}>
            <div className="customer-payments-page">

                <div className="customer-payments-header">
                    <div className="customer-payments-heading">
                        <div className="customer-payments-heading-icon">
                            <Wallet size={25} />
                        </div>

                        <div>
                            <h1>{t.title}</h1>
                            <p>{t.subtitle}</p>
                        </div>
                    </div>

                    <button
                        type="button"
                        className="customer-payments-refresh"
                        onClick={() => fetchPayments(true)}
                        disabled={loading || refreshing}
                    >
                        <RefreshCw
                            size={17}
                            className={refreshing ? "payments-spinning" : ""}
                        />
                        {t.refresh}
                    </button>
                </div>

                {/* FILTER BUTTONS */}
                {!loading && !error && (
                    <div className="customer-payments-filters">
                        {filterButtons.map((filter) => {
                            const Icon = filter.icon;
                            const isActive = activeFilter === filter.id;

                            return (
                                <button
                                    type="button"
                                    key={filter.id}
                                    className={`customer-payment-filter ${
                                        isActive ? "active" : ""
                                    }`}
                                    onClick={() => setActiveFilter(filter.id)}
                                >
                                    <Icon size={17} />
                                    <span>{filter.label}</span>

                                    <span className="payment-filter-count">
                                        {filterCounts[filter.id]}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                )}

                {/* LOADING */}
                {loading ? (
                    <div className="customer-payments-message">
                        <RefreshCw
                            size={28}
                            className="payments-spinning"
                        />
                        <p>{t.loading}</p>
                    </div>
                ) : error ? (
                    <div className="customer-payments-error">
                        <AlertCircle size={25} />
                        <p>{error}</p>

                        <button
                            type="button"
                            onClick={() => fetchPayments()}
                        >
                            {t.retry}
                        </button>
                    </div>
                ) : bookings.length === 0 ? (
                    <div className="customer-payments-empty">
                        <div className="customer-payments-empty-icon">
                            <Receipt size={38} />
                        </div>

                        <h3>{t.empty}</h3>
                        <p>{t.emptyDesc}</p>
                    </div>
                ) : filteredBookings.length === 0 ? (
                    <div className="customer-payments-empty">
                        <div className="customer-payments-empty-icon">
                            <ListFilter size={38} />
                        </div>

                        <h3>{t.noFilterResults}</h3>

                        <button
                            type="button"
                            className="customer-payment-clear-filter"
                            onClick={() => setActiveFilter("all")}
                        >
                            {t.all}
                        </button>
                    </div>
                ) : (
                    <div className="customer-payments-list">
                        {filteredBookings.map((booking, index) => {
                            const billing = booking.billing || {};
                            const status = normalizeStatus(booking.status);

                            const hasBill =
                                billing.total !== undefined &&
                                billing.total !== null;

                            const hasReceipt = Boolean(billing.billImageUrl);

                            const canConfirm =
                                status === "awaiting_price_confirmation";

                            return (
                                <article
                                    className="customer-payment-card"
                                    key={
                                        booking._id ||
                                        booking.bookingNumber ||
                                        index
                                    }
                                >
                                    {/* CARD HEADER */}
                                    <div className="customer-payment-card-header">
                                        <div className="customer-payment-booking-info">
                                            <div className="customer-payment-icon">
                                                <CreditCard size={21} />
                                            </div>

                                            <div>
                                                <h3>
                                                    {booking.bookingNumber ||
                                                        (isSi ? "වෙන්කිරීම" : "Booking")}
                                                </h3>

                                                <span>
                                                    {t.date}: {getBookingDate(booking)}
                                                </span>
                                            </div>
                                        </div>

                                        <span
                                            className={`customer-payment-status ${getStatusClass(booking)}`}
                                        >
                                            {getStatusLabel(booking)}
                                        </span>
                                    </div>

                                    {/* BILL DETAILS */}
                                    <div className="customer-payment-card-body">
                                        <div className="customer-payment-section-title">
                                            <Receipt size={19} />
                                            <h4>{t.bill}</h4>
                                        </div>

                                        {hasBill ? (
                                            <div className="customer-payment-breakdown">
                                                {billing.roadDistance !== undefined && (
                                                    <div className="payment-detail-row">
                                                        <span>{t.roadDistance}</span>
                                                        <strong>{billing.roadDistance} km</strong>
                                                    </div>
                                                )}

                                                {billing.roadDistanceKm !== undefined && (
                                                    <div className="payment-detail-row">
                                                        <span>{t.roadDistance}</span>
                                                        <strong>{billing.roadDistanceKm} km</strong>
                                                    </div>
                                                )}

                                                {billing.travelFee !== undefined && (
                                                    <div className="payment-detail-row">
                                                        <span>{t.travelFee}</span>
                                                        <strong>{formatCurrency(billing.travelFee)}</strong>
                                                    </div>
                                                )}

                                                {billing.garageFee !== undefined && (
                                                    <div className="payment-detail-row">
                                                        <span>{t.garageFee}</span>
                                                        <strong>{formatCurrency(billing.garageFee)}</strong>
                                                    </div>
                                                )}

                                                {billing.discount !== undefined && (
                                                    <div className="payment-detail-row payment-discount-row">
                                                        <span>{t.discount}</span>
                                                        <strong>- {formatCurrency(billing.discount)}</strong>
                                                    </div>
                                                )}

                                                {billing.subtotal !== undefined && (
                                                    <div className="payment-detail-row">
                                                        <span>{t.subtotal}</span>
                                                        <strong>{formatCurrency(billing.subtotal)}</strong>
                                                    </div>
                                                )}

                                                <div className="payment-detail-row payment-total-row">
                                                    <span>{t.total}</span>
                                                    <strong>{formatCurrency(billing.total)}</strong>
                                                </div>

                                                {billing.paymentMethod && (
                                                    <div className="payment-detail-row">
                                                        <span>{t.paymentMethod}</span>
                                                        <strong>{billing.paymentMethod}</strong>
                                                    </div>
                                                )}
                                            </div>
                                        ) : (
                                            <p className="customer-payment-no-bill">
                                                {t.noBill}
                                            </p>
                                        )}

                                        {/* RECEIPT BUTTON */}
                                        <div className="customer-payment-receipt-section">
                                            <div className="customer-payment-section-title">
                                                <FileText size={19} />
                                                <h4>{t.receipt}</h4>
                                            </div>

                                            {hasReceipt ? (
                                                <div className="customer-payment-receipt-actions">
                                                    <button
                                                        type="button"
                                                        className="customer-payment-view-receipt"
                                                        onClick={() =>
                                                            openReceiptPreview(
                                                                billing.billImageUrl,
                                                                booking.bookingNumber
                                                            )
                                                        }
                                                    >
                                                        <Eye size={17} />
                                                        {t.viewReceipt}
                                                    </button>

                                                    <button
                                                        type="button"
                                                        className="customer-payment-download"
                                                        onClick={() =>
                                                            handleDownloadReceipt(
                                                                billing.billImageUrl,
                                                                booking.bookingNumber
                                                            )
                                                        }
                                                    >
                                                        <Download size={17} />
                                                        {t.download}
                                                    </button>
                                                </div>
                                            ) : (
                                                <p className="customer-payment-no-bill">
                                                    {t.noReceipt}
                                                </p>
                                            )}
                                        </div>
                                    </div>

                                    {/* CONFIRM AND DISPUTE */}
                                    {canConfirm && (
                                        <div className="customer-payment-actions">
                                            <button
                                                type="button"
                                                className="customer-payment-confirm"
                                                onClick={() => handleConfirmPrice(booking)}
                                                disabled={actionLoading}
                                            >
                                                <CheckCircle2 size={18} />
                                                {t.confirm}
                                            </button>

                                            <button
                                                type="button"
                                                className="customer-payment-dispute"
                                                onClick={() => openDisputeModal(booking)}
                                                disabled={actionLoading}
                                            >
                                                <AlertCircle size={18} />
                                                {t.dispute}
                                            </button>
                                        </div>
                                    )}

                                    {/* STATUS NOTICE */}
                                    {status === "price_disputed" && (
                                        <div className="customer-payment-notice disputed-notice">
                                            <AlertCircle size={18} />
                                            <span>{t.disputedStatus}</span>
                                        </div>
                                    )}

                                    {status === "completed" && (
                                        <div className="customer-payment-notice completed-notice">
                                            <CheckCircle2 size={18} />
                                            <span>{t.completedStatus}</span>
                                        </div>
                                    )}

                                    {status === "awaiting_price_confirmation" && (
                                        <div className="customer-payment-notice pending-notice">
                                            <Clock size={18} />
                                            <span>{t.awaiting}</span>
                                        </div>
                                    )}

                                    {getPaymentCategory(booking) === "in_progress" && (
                                        <div className="customer-payment-notice progress-notice">
                                            <Wrench size={18} />
                                            <span>{t.inProgressStatus}</span>
                                        </div>
                                    )}
                                </article>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* RECEIPT PREVIEW MODAL */}
            {selectedReceipt && (
                <div
                    className="customer-receipt-modal-overlay"
                    onClick={closeReceiptPreview}
                >
                    <div
                        className="customer-receipt-modal"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <div className="customer-receipt-modal-header">
                            <div className="customer-receipt-modal-title">
                                <div className="customer-receipt-modal-icon">
                                    <Receipt size={20} />
                                </div>

                                <div>
                                    <h3>{t.receipt}</h3>
                                    <p>{selectedReceipt.bookingNumber || ""}</p>
                                </div>
                            </div>

                            <button
                                type="button"
                                className="customer-receipt-modal-close"
                                onClick={closeReceiptPreview}
                                aria-label="Close receipt"
                            >
                                <X size={21} />
                            </button>
                        </div>

                        <div className="customer-receipt-preview-body">
                            {selectedReceipt.type === "pdf" ? (
                                <iframe
                                    src={selectedReceipt.url}
                                    title="Payment Receipt PDF"
                                    className="customer-receipt-pdf-preview"
                                />
                            ) : (
                                <img
                                    src={selectedReceipt.url}
                                    alt="Payment Receipt"
                                    className="customer-receipt-image-preview"
                                />
                            )}
                        </div>

                        <div className="customer-receipt-modal-actions">
                            <a
                                href={selectedReceipt.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="customer-receipt-open-link"
                            >
                                <ExternalLink size={17} />
                                {t.openNewTab}
                            </a>

                            <button
                                type="button"
                                className="customer-payment-download"
                                onClick={() =>
                                    handleDownloadReceipt(
                                        selectedReceipt.url,
                                        selectedReceipt.bookingNumber
                                    )
                                }
                            >
                                <Download size={17} />
                                {t.download}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* DISPUTE MODAL */}
            {showDisputeModal && (
                <div
                    className="customer-payment-modal-overlay"
                    onClick={() => {
                        if (!actionLoading) {
                            setShowDisputeModal(false);
                        }
                    }}
                >
                    <div
                        className="customer-payment-modal"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <div className="customer-payment-modal-header">
                            <div>
                                <h3>{t.disputeTitle}</h3>
                                <p>{selectedBooking?.bookingNumber || ""}</p>
                            </div>

                            <button
                                type="button"
                                onClick={() => setShowDisputeModal(false)}
                                disabled={actionLoading}
                                aria-label="Close"
                            >
                                <X size={21} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmitDispute}>
                            <label htmlFor="payment-dispute-reason">
                                {t.reason}
                            </label>

                            <textarea
                                id="payment-dispute-reason"
                                value={disputeReason}
                                onChange={(event) =>
                                    setDisputeReason(event.target.value)
                                }
                                placeholder={t.reason}
                                rows={5}
                                required
                            />

                            <div className="customer-payment-modal-actions">
                                <button
                                    type="button"
                                    className="payment-modal-cancel"
                                    onClick={() => setShowDisputeModal(false)}
                                    disabled={actionLoading}
                                >
                                    {t.cancel}
                                </button>

                                <button
                                    type="submit"
                                    className="payment-modal-submit"
                                    disabled={actionLoading || !disputeReason.trim()}
                                >
                                    {actionLoading ? t.processing : t.submit}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </DashboardLayout>
    );
}

export default CustomerPayments;
