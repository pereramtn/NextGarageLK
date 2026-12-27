
import { useEffect, useState } from "react";
import axios from "axios";

import {
    Search,
    RefreshCw,
    CalendarDays,
    ClipboardList,
    Clock,
    CheckCircle,
    AlertCircle,
    Filter,
    Eye,
    X,
    User,
    Phone,
    MapPin,
    Car,
    Wrench,
    Building2,
    CreditCard,
    ArrowLeft,
    ArrowRight,
    Receipt,
    FileText,
    Download
} from "lucide-react";

import DashboardLayout from "../../components/dashboard/DashboardLayout";
import "./AdminProviders.css";
import "./AdminBookings.css";

const API_URL = (
    import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");

const API_ORIGIN = API_URL.replace(/\/api\/?$/, "");

function AdminBookings() {
    const [bookings, setBookings] = useState([]);
    const [statistics, setStatistics] = useState({});

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");

    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("");
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const [sort, setSort] = useState("newest");

    const [page, setPage] = useState(1);
    const [pagination, setPagination] = useState({
        totalBookings: 0,
        totalPages: 1,
        currentPage: 1
    });

    const [selectedBooking, setSelectedBooking] = useState(null);
    const [detailsLoading, setDetailsLoading] = useState(false);

    // RECEIPT PREVIEW
    const [receiptPreview, setReceiptPreview] = useState(null);
    const [receiptDownloading, setReceiptDownloading] = useState(false);

    const [language] = useState(
        localStorage.getItem("nextgarage_language") || "en"
    );

    const isSinhala = language === "si";

    const t = {
        title: isSinhala ? "වෙන්කිරීම් කළමනාකරණය" : "Bookings Management",

        subtitle: isSinhala
            ? "සියලුම පාරිභෝගික වෙන්කිරීම් නිරීක්ෂණය සහ කළමනාකරණය කරන්න."
            : "Monitor and manage all customer bookings.",

        total: isSinhala ? "මුළු වෙන්කිරීම්" : "Total Bookings",
        pending: isSinhala ? "බලාපොරොත්තුවෙන්" : "Pending",
        progress: isSinhala ? "සේවාව සිදු වෙමින්" : "In Progress",
        completed: isSinhala ? "සම්පූර්ණ කළ" : "Completed",

        filters: isSinhala ? "සෙවුම් සහ පෙරහන්" : "Search & Filters",

        search: isSinhala
            ? "Booking අංකය, පාරිභෝගිකයා, දුරකථනය හෝ වාහනය සොයන්න..."
            : "Search booking number, customer, phone or vehicle...",

        all: isSinhala ? "සියලු තත්ත්වයන්" : "All Statuses",
        status: isSinhala ? "තත්ත්වය" : "Status",
        startDate: isSinhala ? "ආරම්භක දිනය" : "Start Date",
        endDate: isSinhala ? "අවසන් දිනය" : "End Date",

        newest: isSinhala ? "අලුත්ම පළමුව" : "Newest First",
        oldest: isSinhala ? "පැරණිම පළමුව" : "Oldest First",

        bookingNo: isSinhala ? "වෙන්කිරීමේ අංකය" : "Booking Number",
        customer: isSinhala ? "පාරිභෝගිකයා" : "Customer",
        provider: isSinhala ? "සේවා සපයන්නා" : "Provider",
        vehicle: isSinhala ? "වාහනය" : "Vehicle",
        date: isSinhala ? "දිනය" : "Date",
        price: isSinhala ? "මිල" : "Final Price",
        actions: isSinhala ? "ක්‍රියාමාර්ග" : "Actions",

        loading: isSinhala
            ? "වෙන්කිරීම් ලබාගනිමින්..."
            : "Loading bookings...",

        noBookings: isSinhala
            ? "වෙන්කිරීම් හමු නොවීය."
            : "No bookings found.",

        error: isSinhala
            ? "වෙන්කිරීම් ලබාගැනීමට නොහැකි විය."
            : "Unable to load bookings.",

        retry: isSinhala ? "නැවත උත්සාහ කරන්න" : "Try Again",
        refresh: isSinhala ? "නැවත ලබාගන්න" : "Refresh",
        view: isSinhala ? "විස්තර බලන්න" : "View Details",
        details: isSinhala ? "වෙන්කිරීමේ විස්තර" : "Booking Details",
        close: isSinhala ? "වසන්න" : "Close",

        customerName: isSinhala ? "පාරිභෝගික නම" : "Customer Name",
        phone: isSinhala ? "දුරකථන අංකය" : "Phone Number",
        providerName: isSinhala ? "සේවා සපයන්නා" : "Service Provider",
        garage: isSinhala ? "ගරාජය" : "Garage",
        service: isSinhala ? "සේවාව" : "Service",
        vehicleType: isSinhala ? "වාහන වර්ගය" : "Vehicle Type",
        vehicleNumber: isSinhala ? "වාහන අංකය" : "Vehicle Number",
        issue: isSinhala ? "වාහනයේ ගැටලුව" : "Issue Description",
        location: isSinhala ? "ස්ථානය" : "Location",
        finalPrice: isSinhala ? "අවසන් මිල" : "Final Price",
        created: isSinhala ? "වෙන්කළ දිනය" : "Booking Date",
        updated: isSinhala ? "අවසන් යාවත්කාලීන කිරීම" : "Last Updated",

        pendingLabel: isSinhala ? "බලාපොරොත්තුවෙන්" : "Pending",
        accepted: isSinhala ? "පිළිගෙන ඇත" : "Accepted",
        rejected: isSinhala ? "ප්‍රතික්ෂේප කර ඇත" : "Rejected",
        inProgress: isSinhala ? "සේවාව සිදු වෙමින්" : "In Progress",

        awaitingPrice: isSinhala
            ? "මිල තහවුරු කිරීම බලාපොරොත්තුවෙන්"
            : "Awaiting Price Confirmation",

        disputed: isSinhala ? "මිල පිළිබඳ ගැටලුවක්" : "Price Disputed",
        completedLabel: isSinhala ? "සම්පූර්ණයි" : "Completed",
        cancelled: isSinhala ? "අවලංගු කර ඇත" : "Cancelled",

        rejectionReason: isSinhala ? "ප්‍රතික්ෂේප කිරීමට හේතුව" : "Rejection Reason",
        cancellationReason: isSinhala ? "අවලංගු කිරීමට හේතුව" : "Cancellation Reason",
        disputeReason: isSinhala ? "මිල පිළිබඳ විරෝධතාව" : "Price Dispute Reason",

        notAvailable: isSinhala ? "තොරතුරු නොමැත" : "Not Available",
        page: isSinhala ? "පිටුව" : "Page",
        of: isSinhala ? "/" : "of",
        previous: isSinhala ? "පෙර" : "Previous",
        next: isSinhala ? "ඊළඟ" : "Next",
        results: isSinhala ? "ප්‍රතිඵල" : "Results",

        receipt: isSinhala ? "ගෙවීම් රිසිට්පත" : "Payment Receipt",
        viewReceipt: isSinhala ? "රිසිට්පත බලන්න" : "View Receipt",
        downloadReceipt: isSinhala ? "රිසිට්පත බාගත කරන්න" : "Download Receipt",

        noReceipt: isSinhala
            ? "මෙම වෙන්කිරීම සඳහා රිසිට්පතක් Upload කර නොමැත."
            : "No receipt has been uploaded for this booking.",

        receiptLoading: isSinhala
            ? "රිසිට්පත බාගත කරමින්..."
            : "Downloading receipt..."
    };

    const statusOptions = [
        { value: "pending", label: t.pendingLabel },
        { value: "accepted", label: t.accepted },
        { value: "rejected", label: t.rejected },
        { value: "in_progress", label: t.inProgress },
        { value: "awaiting_price_confirmation", label: t.awaitingPrice },
        { value: "price_disputed", label: t.disputed },
        { value: "completed", label: t.completedLabel },
        { value: "cancelled", label: t.cancelled }
    ];

    const getToken = () => {
        return (
            localStorage.getItem("nextgarage_token") ||
            sessionStorage.getItem("nextgarage_token")
        );
    };

    const getStatusLabel = (value) => {
        const item = statusOptions.find(
            (option) => option.value === value
        );

        return item?.label || value || "-";
    };

    const getStatusClass = (value) => {
        const classes = {
            pending: "pending",
            accepted: "accepted",
            rejected: "rejected",
            in_progress: "in-progress",
            awaiting_price_confirmation: "awaiting",
            price_disputed: "disputed",
            completed: "completed",
            cancelled: "cancelled"
        };

        return classes[value] || "pending";
    };

    const formatDate = (date) => {
        if (!date) return "-";

        return new Date(date).toLocaleString(
            isSinhala ? "si-LK" : "en-GB",
            {
                day: "2-digit",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit"
            }
        );
    };

    const formatPrice = (price) => {
        if (price === null || price === undefined) {
            return t.notAvailable;
        }

        return `Rs. ${Number(price).toLocaleString("en-LK", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        })}`;
    };

    // RESOLVE IMAGE / PDF URL

    const resolveAssetUrl = (filePath) => {
        if (!filePath || typeof filePath !== "string") {
            return "";
        }

        if (/^https?:\/\//i.test(filePath)) {
            return filePath;
        }

        return `${API_ORIGIN}${filePath.startsWith("/") ? "" : "/"}${filePath}`;
    };

    // GET RECEIPT PATH FROM BOOKING

    const getReceiptPath = (booking) => {
        if (!booking) return "";

        const possiblePaths = [
            booking.billing?.billImageUrl,
            booking.billing?.receiptUrl,
            booking.billing?.receipt,
            booking.billing?.billReceipt,
            booking.billImageUrl,
            booking.receiptUrl,
            booking.paymentReceipt,
            booking.receipt
        ];

        const receipt = possiblePaths.find(
            (item) => typeof item === "string" && item.trim() !== ""
        );

        if (receipt) return receipt;

        // Handle receipt object format
        const possibleObjects = [
            booking.billing?.receipt,
            booking.paymentReceipt,
            booking.receipt
        ];

        for (const item of possibleObjects) {
            if (item && typeof item === "object") {
                const objectPath =
                    item.url ||
                    item.path ||
                    item.fileUrl ||
                    item.filePath ||
                    item.filename;

                if (objectPath) return objectPath;
            }
        }

        return "";
    };

    const isPdfReceipt = (filePath) => {
        return /\.pdf(?:[?#].*)?$/i.test(filePath || "");
    };

    // FETCH STATISTICS

    const fetchStatistics = async (token) => {
        try {
            const response = await axios.get(
                `${API_URL}/admin/bookings/statistics`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            if (response.data.success) {
                setStatistics(response.data.statistics || {});
            }
        } catch (err) {
            console.error(
                "Booking statistics error:",
                err.response?.data || err.message
            );
        }
    };

    // FETCH BOOKINGS

    const fetchBookings = async (showRefresh = false) => {
        try {
            if (showRefresh) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            setError("");

            const token = getToken();

            if (!token) {
                setBookings([]);
                setError(
                    isSinhala
                        ? "Login සැසිය අවසන් වී ඇත. නැවත Login වන්න."
                        : "Your login session has expired. Please log in again."
                );
                return;
            }

            const params = {
                page,
                limit: 10,
                sort
            };

            if (search.trim()) params.search = search.trim();
            if (status) params.status = status;
            if (startDate) params.startDate = startDate;
            if (endDate) params.endDate = endDate;

            const [bookingResponse] = await Promise.all([
                axios.get(`${API_URL}/admin/bookings`, {
                    headers: {
                        Authorization: `Bearer ${token}`
                    },
                    params
                }),
                fetchStatistics(token)
            ]);

            if (bookingResponse.data.success) {
                setBookings(bookingResponse.data.bookings || []);

                setPagination(
                    bookingResponse.data.pagination || {
                        totalBookings: 0,
                        totalPages: 1,
                        currentPage: 1
                    }
                );
            } else {
                setBookings([]);
                setError(t.error);
            }

        } catch (err) {
            console.error(
                "Fetch bookings error:",
                err.response?.data || err.message
            );

            setBookings([]);
            setError(err.response?.data?.message || t.error);

        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchBookings();
        }, 350);

        return () => clearTimeout(timer);
    }, [search, status, startDate, endDate, sort, page]);

    // RESET PAGE WHEN FILTERS CHANGE

    const handleFilterChange = (setter, value) => {
        setter(value);
        setPage(1);
    };

    // VIEW BOOKING DETAILS

    const viewBookingDetails = async (bookingId) => {
        try {
            setDetailsLoading(true);
            setSelectedBooking(null);
            setReceiptPreview(null);

            const token = getToken();

            const response = await axios.get(
                `${API_URL}/admin/bookings/${bookingId}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            if (response.data.success) {
                setSelectedBooking(response.data.booking);
            }

        } catch (err) {
            console.error(
                "Booking details error:",
                err.response?.data || err.message
            );

            alert(
                err.response?.data?.message || t.error
            );

        } finally {
            setDetailsLoading(false);
        }
    };

    // OPEN RECEIPT MODAL

    const openReceiptPreview = (booking) => {
        const receiptPath = getReceiptPath(booking);

        if (!receiptPath) {
            return;
        }

        setReceiptPreview({
            url: resolveAssetUrl(receiptPath),
            filePath: receiptPath,
            type: isPdfReceipt(receiptPath) ? "pdf" : "image",
            bookingNumber: booking.bookingNumber || "-"
        });
    };

    // DOWNLOAD RECEIPT

    const handleDownloadReceipt = async () => {
        if (!receiptPreview?.url) return;

        try {
            setReceiptDownloading(true);

            const token = getToken();

            const response = await fetch(receiptPreview.url, {
                method: "GET",
                headers: token
                    ? {
                        Authorization: `Bearer ${token}`
                    }
                    : {}
            });

            if (!response.ok) {
                throw new Error("Unable to download receipt.");
            }

            const blob = await response.blob();
            const blobUrl = window.URL.createObjectURL(blob);

            const extension =
                receiptPreview.type === "pdf" ? "pdf" : "jpg";

            const link = document.createElement("a");

            link.href = blobUrl;
            link.download = `Receipt-${receiptPreview.bookingNumber}.${extension}`;

            document.body.appendChild(link);
            link.click();
            link.remove();

            window.URL.revokeObjectURL(blobUrl);

        } catch (err) {
            console.error("Receipt download error:", err);

            // Fallback: open the receipt in a new tab
            window.open(receiptPreview.url, "_blank", "noopener,noreferrer");

        } finally {
            setReceiptDownloading(false);
        }
    };

    const providerName = (booking) => {
        return (
            booking.provider?.businessName ||
            booking.provider?.name ||
            "-"
        );
    };

    const serviceName = (booking) => {
        return booking.service?.serviceName || "-";
    };

    const renderDetail = (icon, label, value) => (
        <div className="admin-booking-detail-item">
            {icon}
            <div>
                <span>{label}</span>
                <strong>{value || t.notAvailable}</strong>
            </div>
        </div>
    );

    const stats = [
        {
            title: t.total,
            value: statistics.totalBookings ?? 0,
            icon: <ClipboardList size={24} />,
            className: "total"
        },
        {
            title: t.pending,
            value: statistics.pending ?? 0,
            icon: <Clock size={24} />,
            className: "pending"
        },
        {
            title: t.progress,
            value: statistics.in_progress ?? 0,
            icon: <RefreshCw size={24} />,
            className: "progress"
        },
        {
            title: t.completed,
            value: statistics.completed ?? 0,
            icon: <CheckCircle size={24} />,
            className: "completed"
        }
    ];

    const selectedReceiptPath = getReceiptPath(selectedBooking);

    return (
        <DashboardLayout role="admin" pageTitle={t.title}>
            <div className="admin-providers-page admin-bookings-page">

                {/* PAGE HEADING */}

                <div className="admin-providers-heading">
                    <div>
                        <h1>{t.title}</h1>
                        <p>{t.subtitle}</p>
                    </div>

                    <button
                        type="button"
                        className="admin-providers-refresh"
                        onClick={() => fetchBookings(true)}
                        disabled={loading || refreshing}
                    >
                        <RefreshCw
                            size={18}
                            className={refreshing ? "refresh-spinning" : ""}
                        />
                        <span>{t.refresh}</span>
                    </button>
                </div>

                {/* SUMMARY CARDS */}

                <div className="admin-bookings-summary-grid">
                    {stats.map((item) => (
                        <div
                            className={`admin-bookings-summary-card ${item.className}`}
                            key={item.className}
                        >
                            <div className="admin-bookings-summary-icon">
                                {item.icon}
                            </div>

                            <div>
                                <p>{item.title}</p>
                                <h2>{item.value}</h2>
                            </div>
                        </div>
                    ))}
                </div>

                {/* FILTERS */}

                <div className="admin-providers-filter-card">
                    <div className="admin-providers-filter-heading">
                        <Filter size={19} />
                        <h3>{t.filters}</h3>
                    </div>

                    <div className="admin-bookings-filter-grid">

                        <div className="admin-providers-search admin-bookings-search">
                            <Search size={19} />
                            <input
                                type="text"
                                placeholder={t.search}
                                value={search}
                                onChange={(e) =>
                                    handleFilterChange(setSearch, e.target.value)
                                }
                            />
                        </div>

                        <select
                            value={status}
                            onChange={(e) =>
                                handleFilterChange(setStatus, e.target.value)
                            }
                        >
                            <option value="">{t.all}</option>

                            {statusOptions.map((item) => (
                                <option
                                    key={item.value}
                                    value={item.value}
                                >
                                    {item.label}
                                </option>
                            ))}
                        </select>

                        <div className="admin-bookings-date-filter">
                            <CalendarDays size={17} />
                            <input
                                type="date"
                                value={startDate}
                                max={endDate || undefined}
                                onChange={(e) =>
                                    handleFilterChange(setStartDate, e.target.value)
                                }
                            />
                        </div>

                        <div className="admin-bookings-date-filter">
                            <CalendarDays size={17} />
                            <input
                                type="date"
                                value={endDate}
                                min={startDate || undefined}
                                onChange={(e) =>
                                    handleFilterChange(setEndDate, e.target.value)
                                }
                            />
                        </div>

                        <select
                            value={sort}
                            onChange={(e) =>
                                handleFilterChange(setSort, e.target.value)
                            }
                        >
                            <option value="newest">{t.newest}</option>
                            <option value="oldest">{t.oldest}</option>
                        </select>
                    </div>
                </div>

                {/* BOOKINGS TABLE */}

                <div className="admin-providers-table-card">
                    <div className="admin-providers-table-heading">
                        <div>
                            <h2>{t.title}</h2>
                            <span>
                                {pagination.totalBookings || 0} {t.results}
                            </span>
                        </div>
                    </div>

                    {loading ? (
                        <div className="admin-providers-loading">
                            <div className="admin-loading-spinner"></div>
                            <p>{t.loading}</p>
                        </div>
                    ) : error ? (
                        <div className="admin-providers-error">
                            <AlertCircle size={35} />
                            <p>{error}</p>
                            <button
                                type="button"
                                onClick={() => fetchBookings()}
                            >
                                {t.retry}
                            </button>
                        </div>
                    ) : bookings.length === 0 ? (
                        <div className="admin-providers-empty">
                            <ClipboardList size={42} />
                            <p>{t.noBookings}</p>
                        </div>
                    ) : (
                        <>
                            <div className="admin-providers-table-wrapper">
                                <table className="admin-providers-table admin-bookings-table">
                                    <thead>
                                        <tr>
                                            <th>{t.bookingNo}</th>
                                            <th>{t.customer}</th>
                                            <th>{t.provider}</th>
                                            <th>{t.vehicle}</th>
                                            <th>{t.date}</th>
                                            <th>{t.status}</th>
                                            <th>{t.price}</th>
                                            <th>{t.actions}</th>
                                        </tr>
                                    </thead>

                                    <tbody>
                                        {bookings.map((booking) => (
                                            <tr key={booking._id}>
                                                <td>
                                                    <strong className="admin-booking-number">
                                                        {booking.bookingNumber || "-"}
                                                    </strong>
                                                </td>

                                                <td>
                                                    <div className="admin-booking-customer">
                                                        <strong>{booking.customerName || "-"}</strong>
                                                        <span>{booking.customerPhone || "-"}</span>
                                                    </div>
                                                </td>

                                                <td>
                                                    <div className="admin-booking-provider">
                                                        <strong>{providerName(booking)}</strong>
                                                        <span>{booking.provider?.phone || "-"}</span>
                                                    </div>
                                                </td>

                                                <td>
                                                    <div className="admin-booking-vehicle">
                                                        <strong>{booking.vehicleType || "-"}</strong>
                                                        <span>{booking.vehicleNumber || "-"}</span>
                                                    </div>
                                                </td>

                                                <td>{formatDate(booking.createdAt)}</td>

                                                <td>
                                                    <span className={`admin-booking-status ${getStatusClass(booking.status)}`}>
                                                        {getStatusLabel(booking.status)}
                                                    </span>
                                                </td>

                                                <td>
                                                    {formatPrice(booking.finalPrice)}
                                                </td>

                                                <td>
                                                    <button
                                                        type="button"
                                                        className="admin-booking-view-btn"
                                                        title={t.view}
                                                        onClick={() =>
                                                            viewBookingDetails(booking._id)
                                                        }
                                                    >
                                                        <Eye size={17} />
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {/* PAGINATION */}

                            <div className="admin-bookings-pagination">
                                <span>
                                    {t.page} {pagination.currentPage || page} {t.of}{" "}
                                    {pagination.totalPages || 1}
                                </span>

                                <div>
                                    <button
                                        type="button"
                                        disabled={page <= 1 || loading}
                                        onClick={() => setPage((prev) => prev - 1)}
                                    >
                                        <ArrowLeft size={16} />
                                        {t.previous}
                                    </button>

                                    <button
                                        type="button"
                                        disabled={
                                            page >= (pagination.totalPages || 1) ||
                                            loading
                                        }
                                        onClick={() => setPage((prev) => prev + 1)}
                                    >
                                        {t.next}
                                        <ArrowRight size={16} />
                                    </button>
                                </div>
                            </div>
                        </>
                    )}
                </div>

                {/* BOOKING DETAILS MODAL */}

                {(detailsLoading || selectedBooking) && (
                    <div
                        className="admin-booking-modal-overlay"
                        onClick={() => {
                            if (!detailsLoading) {
                                setSelectedBooking(null);
                            }
                        }}
                    >
                        <div
                            className="admin-booking-modal"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="admin-booking-modal-heading">
                                <div>
                                    <h2>{t.details}</h2>
                                    <p>{selectedBooking?.bookingNumber || ""}</p>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => setSelectedBooking(null)}
                                    disabled={detailsLoading}
                                >
                                    <X size={20} />
                                </button>
                            </div>

                            {detailsLoading ? (
                                <div className="admin-providers-loading">
                                    <div className="admin-loading-spinner"></div>
                                    <p>{t.loading}</p>
                                </div>
                            ) : selectedBooking && (
                                <div className="admin-booking-modal-body">

                                    <div className="admin-booking-detail-status">
                                        <span className={`admin-booking-status ${getStatusClass(selectedBooking.status)}`}>
                                            {getStatusLabel(selectedBooking.status)}
                                        </span>
                                    </div>

                                    <div className="admin-booking-details-grid">

                                        {renderDetail(
                                            <User size={18} />,
                                            t.customerName,
                                            selectedBooking.customerName
                                        )}

                                        {renderDetail(
                                            <Phone size={18} />,
                                            t.phone,
                                            selectedBooking.customerPhone
                                        )}

                                        {renderDetail(
                                            <Building2 size={18} />,
                                            t.providerName,
                                            selectedBooking.provider?.name
                                        )}

                                        {renderDetail(
                                            <Building2 size={18} />,
                                            t.garage,
                                            selectedBooking.provider?.businessName
                                        )}

                                        {renderDetail(
                                            <Wrench size={18} />,
                                            t.service,
                                            serviceName(selectedBooking)
                                        )}

                                        {renderDetail(
                                            <Car size={18} />,
                                            t.vehicleType,
                                            selectedBooking.vehicleType
                                        )}

                                        {renderDetail(
                                            <Car size={18} />,
                                            t.vehicleNumber,
                                            selectedBooking.vehicleNumber
                                        )}

                                        {renderDetail(
                                            <MapPin size={18} />,
                                            t.location,
                                            selectedBooking.locationAddress
                                        )}

                                        {renderDetail(
                                            <CreditCard size={18} />,
                                            t.finalPrice,
                                            formatPrice(selectedBooking.finalPrice)
                                        )}

                                        {renderDetail(
                                            <CalendarDays size={18} />,
                                            t.created,
                                            formatDate(selectedBooking.createdAt)
                                        )}

                                        {renderDetail(
                                            <CalendarDays size={18} />,
                                            t.updated,
                                            formatDate(selectedBooking.updatedAt)
                                        )}
                                    </div>

                                    {/* ISSUE DESCRIPTION */}

                                    <div className="admin-booking-description">
                                        <h3>{t.issue}</h3>
                                        <p>{selectedBooking.issueDescription || "-"}</p>
                                    </div>

                                    {/* REJECTION REASON */}

                                    {selectedBooking.rejectionReason && (
                                        <div className="admin-booking-description reason">
                                            <h3>{t.rejectionReason}</h3>
                                            <p>{selectedBooking.rejectionReason}</p>
                                        </div>
                                    )}

                                    {/* CANCELLATION REASON */}

                                    {selectedBooking.cancellationReason && (
                                        <div className="admin-booking-description reason">
                                            <h3>{t.cancellationReason}</h3>
                                            <p>{selectedBooking.cancellationReason}</p>
                                        </div>
                                    )}

                                    {/* PRICE DISPUTE REASON */}

                                    {selectedBooking.priceDisputeReason && (
                                        <div className="admin-booking-description reason">
                                            <h3>{t.disputeReason}</h3>
                                            <p>{selectedBooking.priceDisputeReason}</p>
                                        </div>
                                    )}

                                    {/* PAYMENT RECEIPT SECTION */}

                                    <div className="admin-booking-receipt-section">
                                        <div className="admin-booking-receipt-heading">
                                            <div className="admin-booking-receipt-icon">
                                                <Receipt size={21} />
                                            </div>

                                            <div>
                                                <h3>{t.receipt}</h3>
                                                <p>{selectedBooking.bookingNumber}</p>
                                            </div>
                                        </div>

                                        {selectedReceiptPath ? (
                                            <div className="admin-booking-receipt-available">
                                                <div className="admin-booking-receipt-file">
                                                    <FileText size={20} />

                                                    <div>
                                                        <strong>
                                                            {isPdfReceipt(selectedReceiptPath)
                                                                ? "PDF Receipt"
                                                                : "Image Receipt"}
                                                        </strong>

                                                        <span>
                                                            {isSinhala
                                                                ? "Provider විසින් Upload කරන ලදී"
                                                                : "Uploaded by Provider"}
                                                        </span>
                                                    </div>
                                                </div>

                                                <button
                                                    type="button"
                                                    className="admin-booking-receipt-view-btn"
                                                    onClick={() =>
                                                        openReceiptPreview(selectedBooking)
                                                    }
                                                >
                                                    <Eye size={17} />
                                                    {t.viewReceipt}
                                                </button>
                                            </div>
                                        ) : (
                                            <div className="admin-booking-no-receipt">
                                                <AlertCircle size={19} />
                                                <p>{t.noReceipt}</p>
                                            </div>
                                        )}
                                    </div>

                                    <div className="admin-booking-modal-footer">
                                        <button
                                            type="button"
                                            onClick={() => setSelectedBooking(null)}
                                        >
                                            {t.close}
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* RECEIPT PREVIEW MODAL */}

                {receiptPreview && (
                    <div
                        className="admin-receipt-preview-overlay"
                        onClick={() => setReceiptPreview(null)}
                    >
                        <div
                            className="admin-receipt-preview-modal"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="admin-receipt-preview-header">
                                <div>
                                    <div className="admin-receipt-preview-title">
                                        <Receipt size={21} />
                                        <h2>{t.receipt}</h2>
                                    </div>

                                    <p>
                                        {receiptPreview.bookingNumber}
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => setReceiptPreview(null)}
                                    aria-label="Close receipt"
                                >
                                    <X size={21} />
                                </button>
                            </div>

                            <div className="admin-receipt-preview-content">
                                {receiptPreview.type === "pdf" ? (
                                    <iframe
                                        src={receiptPreview.url}
                                        title="Payment Receipt"
                                        className="admin-receipt-pdf"
                                    />
                                ) : (
                                    <img
                                        src={receiptPreview.url}
                                        alt="Payment Receipt"
                                        className="admin-receipt-image"
                                    />
                                )}
                            </div>

                            <div className="admin-receipt-preview-footer">
                                <button
                                    type="button"
                                    onClick={handleDownloadReceipt}
                                    disabled={receiptDownloading}
                                >
                                    <Download size={17} />
                                    {receiptDownloading
                                        ? t.receiptLoading
                                        : t.downloadReceipt}
                                </button>

                                <button
                                    type="button"
                                    className="admin-receipt-close-btn"
                                    onClick={() => setReceiptPreview(null)}
                                >
                                    <X size={17} />
                                    {t.close}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

            </div>
        </DashboardLayout>
    );
}

export default AdminBookings;
