import { useEffect, useState } from "react";
import axios from "axios";

import {
    Search,
    RefreshCw,
    Users,
    UserCheck,
    UserX,
    AlertCircle,
    Filter,
    ShieldCheck,
    Eye,
    X,
    CalendarDays,
    Mail,
    Phone,
    ClipboardList,
    CarFront,
    MapPin,
    Wrench,
    Clock3,
    Hash,
    UserRound,
    CheckCircle2
} from "lucide-react";

import DashboardLayout from "../../components/dashboard/DashboardLayout";
import "./AdminProviders.css";
import "./AdminCustomers.css";

const API_URL =
    import.meta.env.VITE_API_URL || "http://localhost:5000/api";

function AdminCustomers() {
    // =====================================
    // REGISTERED CUSTOMERS STATES
    // =====================================

    const [customers, setCustomers] = useState([]);

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");

    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("");

    const [selectedCustomer, setSelectedCustomer] = useState(null);
    const [detailsLoading, setDetailsLoading] = useState(false);

    const [actionLoading, setActionLoading] = useState("");

    // =====================================
    // GUEST BOOKINGS STATES
    // =====================================

    const [guestBookings, setGuestBookings] = useState([]);
    const [totalGuestBookings, setTotalGuestBookings] = useState(0);
    const [guestSearch, setGuestSearch] = useState("");

    const [guestLoading, setGuestLoading] = useState(true);
    const [guestError, setGuestError] = useState("");

    const [selectedGuestBooking, setSelectedGuestBooking] =
        useState(null);

    const [guestDetailsLoading, setGuestDetailsLoading] =
        useState(false);

    // =====================================
    // LANGUAGE
    // =====================================

    const [language] = useState(
        localStorage.getItem("nextgarage_language") || "en"
    );

    const isSinhala = language === "si";

    const t = {
        title: isSinhala ? "පාරිභෝගිකයින්" : "Customers Management",

        subtitle: isSinhala
            ? "ලියාපදිංචි වී ඇති සියලුම පාරිභෝගික ගිණුම් කළමනාකරණය කරන්න."
            : "View and manage all registered customer accounts.",

        search: isSinhala
            ? "නම, දුරකථන අංකය හෝ විද්‍යුත් තැපෑල සොයන්න..."
            : "Search name, phone or email...",

        filters: isSinhala ? "සෙවුම් සහ පෙරහන්" : "Search & Filters",

        all: isSinhala ? "සියල්ල" : "All",

        active: isSinhala ? "සක්‍රීය" : "Active",

        blocked: isSinhala ? "අවහිර කර ඇත" : "Blocked",

        total: isSinhala ? "සොයාගත් පාරිභෝගිකයින්" : "Customers Found",

        activeCustomers: isSinhala
            ? "සක්‍රීය පාරිභෝගිකයින්"
            : "Active Customers",

        blockedCustomers: isSinhala
            ? "අවහිර කළ පාරිභෝගිකයින්"
            : "Blocked Customers",

        customer: isSinhala ? "පාරිභෝගිකයා" : "Customer",

        phone: isSinhala ? "දුරකථන අංකය" : "Phone",

        email: isSinhala ? "විද්‍යුත් තැපෑල" : "Email",

        accountStatus: isSinhala ? "ගිණුම් තත්ත්වය" : "Account Status",

        registered: isSinhala ? "ලියාපදිංචි දිනය" : "Registered Date",

        actions: isSinhala ? "ක්‍රියාමාර්ග" : "Actions",

        noCustomers: isSinhala
            ? "පාරිභෝගිකයින් හමු නොවීය."
            : "No customers found.",

        loading: isSinhala
            ? "පාරිභෝගිකයින් ලබාගනිමින්..."
            : "Loading customers...",

        error: isSinhala
            ? "පාරිභෝගිකයින් ලබාගැනීමට නොහැකි විය."
            : "Unable to load customers.",

        retry: isSinhala ? "නැවත උත්සාහ කරන්න" : "Try Again",

        refresh: isSinhala ? "නැවත ලබාගන්න" : "Refresh",

        view: isSinhala ? "විස්තර බලන්න" : "View Details",

        block: isSinhala ? "අවහිර කරන්න" : "Block",

        unblock: isSinhala ? "අවහිර කිරීම ඉවත් කරන්න" : "Unblock",

        details: isSinhala ? "පාරිභෝගික විස්තර" : "Customer Details",

        name: isSinhala ? "සම්පූර්ණ නම" : "Full Name",

        status: isSinhala ? "තත්ත්වය" : "Status",

        close: isSinhala ? "වසන්න" : "Close",

        confirmBlock: isSinhala
            ? "මෙම පාරිභෝගික ගිණුම අවහිර කිරීමට අවශ්‍යද?"
            : "Are you sure you want to block this customer?",

        confirmUnblock: isSinhala
            ? "මෙම පාරිභෝගික ගිණුමේ අවහිර කිරීම ඉවත් කිරීමට අවශ්‍යද?"
            : "Are you sure you want to unblock this customer?",

        actionSuccess: isSinhala
            ? "ගිණුමේ තත්ත්වය සාර්ථකව යාවත්කාලීන කරන ලදී."
            : "Customer account status updated successfully.",

        actionError: isSinhala
            ? "ගිණුමේ තත්ත්වය යාවත්කාලීන කිරීමට නොහැකි විය."
            : "Unable to update customer status.",

        loadingDetails: isSinhala
            ? "විස්තර ලබාගනිමින්..."
            : "Loading customer details...",

        phoneVerified: isSinhala
            ? "දුරකථන සත්‍යාපනය"
            : "Phone Verification",

        verified: isSinhala ? "සත්‍යාපිතයි" : "Verified",

        notVerified: isSinhala ? "සත්‍යාපනය කර නැත" : "Not Verified",

        joined: isSinhala ? "ලියාපදිංචි වූ දිනය" : "Joined Date",

        // GUEST BOOKINGS

        guestTitle: isSinhala
            ? "Guest Bookings"
            : "Guest Bookings",

        guestSubtitle: isSinhala
            ? "ගිණුමක් සාදා නොගෙන Guest ලෙස සිදුකරන ලද Bookings බලන්න."
            : "View bookings created by customers without registering an account.",

        totalGuestBookings: isSinhala
            ? "මුළු Guest Bookings"
            : "Total Guest Bookings",

        guestSearch: isSinhala
            ? "Booking අංකය, නම, දුරකථනය හෝ වාහන අංකය සොයන්න..."
            : "Search booking number, name, phone or vehicle number...",

        bookingNumber: isSinhala
            ? "Booking අංකය"
            : "Booking Number",

        provider: isSinhala
            ? "සේවා සපයන්නා"
            : "Provider",

        vehicle: isSinhala
            ? "වාහනය"
            : "Vehicle",

        bookingStatus: isSinhala
            ? "Booking තත්ත්වය"
            : "Booking Status",

        bookingDate: isSinhala
            ? "Booking දිනය"
            : "Booking Date",

        noGuestBookings: isSinhala
            ? "Guest Bookings හමු නොවීය."
            : "No guest bookings found.",

        guestLoading: isSinhala
            ? "Guest Bookings ලබාගනිමින්..."
            : "Loading guest bookings...",

        guestError: isSinhala
            ? "Guest Bookings ලබාගැනීමට නොහැකි විය."
            : "Unable to load guest bookings.",

        guestDetails: isSinhala
            ? "Guest Booking විස්තර"
            : "Guest Booking Details",

        guestCustomer: isSinhala
            ? "Guest පාරිභෝගිකයා"
            : "Guest Customer",

        service: isSinhala
            ? "සේවාව"
            : "Service",

        vehicleType: isSinhala
            ? "වාහන වර්ගය"
            : "Vehicle Type",

        vehicleNumber: isSinhala
            ? "වාහන අංකය"
            : "Vehicle Number",

        issue: isSinhala
            ? "වාහනයේ ගැටලුව"
            : "Reported Issue",

        location: isSinhala
            ? "ස්ථානය"
            : "Location",

        finalPrice: isSinhala
            ? "අවසාන මිල"
            : "Final Price",

        employee: isSinhala
            ? "පවරා ඇති සේවකයා"
            : "Assigned Employee",

        employeePhone: isSinhala
            ? "සේවක දුරකථන අංකය"
            : "Employee Contact",

        pending: isSinhala ? "බලාපොරොත්තුවෙන්" : "Pending",

        accepted: isSinhala ? "පිළිගෙන ඇත" : "Accepted",

        rejected: isSinhala ? "ප්‍රතික්ෂේප කර ඇත" : "Rejected",

        in_progress: isSinhala ? "සේවාව සිදුකරමින්" : "In Progress",

        awaiting_price_confirmation: isSinhala
            ? "මිල තහවුරු කිරීම බලාපොරොත්තුවෙන්"
            : "Awaiting Price Confirmation",

        price_disputed: isSinhala
            ? "මිල පිළිබඳ ගැටලුවක්"
            : "Price Disputed",

        completed: isSinhala ? "සම්පූර්ණයි" : "Completed",

        cancelled: isSinhala ? "අවලංගු කර ඇත" : "Cancelled",

        notAssigned: isSinhala
            ? "තවම පවරා නැත"
            : "Not assigned",

        notAvailable: isSinhala
            ? "ලබාගත නොහැක"
            : "Not available",

        currency: "LKR"
    };

    // =====================================
    // AUTH TOKEN
    // =====================================

    const getToken = () => {
        return (
            localStorage.getItem("nextgarage_token") ||
            sessionStorage.getItem("nextgarage_token")
        );
    };

    const getAuthConfig = () => {
        const token = getToken();

        return {
            headers: {
                Authorization: `Bearer ${token}`
            }
        };
    };

    // =====================================
    // FETCH REGISTERED CUSTOMERS
    // =====================================

    const fetchCustomers = async (showRefresh = false) => {
        try {
            if (showRefresh) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            setError("");

            const token = getToken();

            if (!token) {
                setCustomers([]);

                setError(
                    isSinhala
                        ? "Login සැසිය අවසන් වී ඇත. නැවත Login වන්න."
                        : "Your login session has expired. Please log in again."
                );

                return;
            }

            const params = {};

            if (search.trim()) {
                params.search = search.trim();
            }

            if (status) {
                params.status = status;
            }

            const response = await axios.get(
                `${API_URL}/admin/customers`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    },
                    params
                }
            );

            if (response.data.success) {
                setCustomers(response.data.customers || []);
            } else {
                setCustomers([]);
                setError(t.error);
            }
        } catch (err) {
            console.error(
                "Fetch customers error:",
                err.response?.data || err.message
            );

            setCustomers([]);

            setError(
                err.response?.data?.message || t.error
            );
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchCustomers();
        }, 350);

        return () => clearTimeout(timer);
    }, [search, status]);

    // =====================================
    // FETCH GUEST BOOKINGS
    // =====================================

    const fetchGuestBookings = async () => {
        try {
            setGuestLoading(true);
            setGuestError("");

            const token = getToken();

            if (!token) {
                setGuestBookings([]);
                setTotalGuestBookings(0);

                setGuestError(
                    isSinhala
                        ? "Login සැසිය අවසන් වී ඇත. නැවත Login වන්න."
                        : "Your login session has expired. Please log in again."
                );

                return;
            }

            const params = {
                limit: 100
            };

            if (guestSearch.trim()) {
                params.search = guestSearch.trim();
            }

            const response = await axios.get(
                `${API_URL}/admin/guest-bookings`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    },
                    params
                }
            );

            if (response.data.success) {
                setGuestBookings(response.data.bookings || []);

                setTotalGuestBookings(
                    response.data.totalGuestBookings ?? 0
                );
            } else {
                setGuestBookings([]);
                setTotalGuestBookings(0);
                setGuestError(t.guestError);
            }
        } catch (err) {
            console.error(
                "Fetch guest bookings error:",
                err.response?.data || err.message
            );

            setGuestBookings([]);

            setGuestError(
                err.response?.data?.message || t.guestError
            );
        } finally {
            setGuestLoading(false);
        }
    };

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchGuestBookings();
        }, 350);

        return () => clearTimeout(timer);
    }, [guestSearch]);

    // =====================================
    // REFRESH BOTH SECTIONS
    // =====================================

    const refreshAll = async () => {
        await Promise.all([
            fetchCustomers(true),
            fetchGuestBookings()
        ]);
    };

    // =====================================
    // REGISTERED CUSTOMER DETAILS
    // =====================================

    const viewCustomerDetails = async (customerId) => {
        try {
            setDetailsLoading(true);
            setSelectedCustomer(null);

            const response = await axios.get(
                `${API_URL}/admin/customers/${customerId}`,
                getAuthConfig()
            );

            if (response.data.success) {
                setSelectedCustomer(response.data.customer);
            }
        } catch (err) {
            console.error(
                "Customer details error:",
                err.response?.data || err.message
            );

            alert(
                err.response?.data?.message ||
                t.actionError
            );
        } finally {
            setDetailsLoading(false);
        }
    };

    // =====================================
    // GUEST BOOKING DETAILS
    // =====================================

    const viewGuestBookingDetails = async (bookingId) => {
        try {
            setGuestDetailsLoading(true);
            setSelectedGuestBooking(null);

            const response = await axios.get(
                `${API_URL}/admin/guest-bookings/${bookingId}`,
                getAuthConfig()
            );

            if (response.data.success) {
                setSelectedGuestBooking(response.data.booking);
            }
        } catch (err) {
            console.error(
                "Guest booking details error:",
                err.response?.data || err.message
            );

            alert(
                err.response?.data?.message ||
                t.guestError
            );
        } finally {
            setGuestDetailsLoading(false);
        }
    };

    // =====================================
    // BLOCK / UNBLOCK CUSTOMER
    // =====================================

    const handleCustomerStatus = async (customer) => {
        const isBlocked = customer.isBlocked;

        const confirmation = window.confirm(
            isBlocked ? t.confirmUnblock : t.confirmBlock
        );

        if (!confirmation) return;

        try {
            setActionLoading(customer._id);

            const endpoint = isBlocked
                ? "unblock"
                : "block";

            const response = await axios.patch(
                `${API_URL}/admin/customers/${customer._id}/${endpoint}`,
                {},
                getAuthConfig()
            );

            if (response.data.success) {
                await fetchCustomers(true);

                if (
                    selectedCustomer &&
                    selectedCustomer._id === customer._id
                ) {
                    await viewCustomerDetails(customer._id);
                }

                alert(t.actionSuccess);
            }
        } catch (err) {
            console.error(
                "Customer status update error:",
                err.response?.data || err.message
            );

            alert(
                err.response?.data?.message ||
                t.actionError
            );
        } finally {
            setActionLoading("");
        }
    };

    // =====================================
    // DATE FORMAT
    // =====================================

    const formatDate = (date) => {
        if (!date) return "-";

        return new Date(date).toLocaleDateString(
            isSinhala ? "si-LK" : "en-GB",
            {
                day: "2-digit",
                month: "short",
                year: "numeric"
            }
        );
    };

    const formatDateTime = (date) => {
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

    // =====================================
    // STATUS LABEL
    // =====================================

    const getGuestStatusLabel = (bookingStatus) => {
        return t[bookingStatus] || bookingStatus || "-";
    };

    const getGuestStatusClass = (bookingStatus) => {
        const allowedStatuses = [
            "pending",
            "accepted",
            "rejected",
            "in_progress",
            "awaiting_price_confirmation",
            "price_disputed",
            "completed",
            "cancelled"
        ];

        return allowedStatuses.includes(bookingStatus)
            ? bookingStatus
            : "pending";
    };

    // =====================================
    // SUMMARY COUNTS
    // =====================================

    const activeCount = customers.filter(
        (customer) => !customer.isBlocked
    ).length;

    const blockedCount = customers.filter(
        (customer) => customer.isBlocked
    ).length;

    return (
        <DashboardLayout
            role="admin"
            pageTitle={t.title}
        >
            <div className="admin-providers-page admin-customers-page">

                {/* PAGE HEADING */}

                <div className="admin-providers-heading">
                    <div>
                        <h1>{t.title}</h1>
                        <p>{t.subtitle}</p>
                    </div>

                    <button
                        type="button"
                        className="admin-providers-refresh"
                        onClick={refreshAll}
                        disabled={loading || refreshing}
                    >
                        <RefreshCw
                            size={18}
                            className={
                                refreshing ? "refresh-spinning" : ""
                            }
                        />

                        <span>{t.refresh}</span>
                    </button>
                </div>

                {/* REGISTERED CUSTOMER SUMMARY */}

                <div className="admin-customers-summary-grid">

                    <div className="admin-customers-summary-card total">
                        <div className="admin-customers-summary-icon">
                            <Users size={24} />
                        </div>

                        <div>
                            <p>{t.total}</p>
                            <h2>{customers.length}</h2>
                        </div>
                    </div>

                    <div className="admin-customers-summary-card active">
                        <div className="admin-customers-summary-icon">
                            <UserCheck size={24} />
                        </div>

                        <div>
                            <p>{t.activeCustomers}</p>
                            <h2>{activeCount}</h2>
                        </div>
                    </div>

                    <div className="admin-customers-summary-card blocked">
                        <div className="admin-customers-summary-icon">
                            <UserX size={24} />
                        </div>

                        <div>
                            <p>{t.blockedCustomers}</p>
                            <h2>{blockedCount}</h2>
                        </div>
                    </div>

                </div>

                {/* REGISTERED CUSTOMER SEARCH */}

                <div className="admin-providers-filter-card">

                    <div className="admin-providers-filter-heading">
                        <Filter size={19} />
                        <h3>{t.filters}</h3>
                    </div>

                    <div className="admin-providers-filter-grid">

                        <div className="admin-providers-search">
                            <Search size={19} />

                            <input
                                type="text"
                                placeholder={t.search}
                                value={search}
                                onChange={(e) =>
                                    setSearch(e.target.value)
                                }
                            />
                        </div>

                        <select
                            value={status}
                            onChange={(e) =>
                                setStatus(e.target.value)
                            }
                        >
                            <option value="">
                                {t.status}: {t.all}
                            </option>

                            <option value="active">
                                {t.active}
                            </option>

                            <option value="blocked">
                                {t.blocked}
                            </option>
                        </select>

                    </div>
                </div>

                {/* REGISTERED CUSTOMERS TABLE */}

                <div className="admin-providers-table-card">

                    <div className="admin-providers-table-heading">
                        <div>
                            <h2>{t.title}</h2>

                            <span>
                                {customers.length} {t.total}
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
                                onClick={() => fetchCustomers()}
                            >
                                {t.retry}
                            </button>
                        </div>
                    ) : customers.length === 0 ? (
                        <div className="admin-providers-empty">
                            <Users size={42} />
                            <p>{t.noCustomers}</p>
                        </div>
                    ) : (
                        <div className="admin-providers-table-wrapper">
                            <table className="admin-providers-table">
                                <thead>
                                    <tr>
                                        <th>{t.customer}</th>
                                        <th>{t.phone}</th>
                                        <th>{t.email}</th>
                                        <th>{t.accountStatus}</th>
                                        <th>{t.registered}</th>
                                        <th>{t.actions}</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {customers.map((customer) => (
                                        <tr key={customer._id}>
                                            <td>
                                                <div className="admin-provider-name">
                                                    <div className="admin-provider-avatar">
                                                        {(customer.name || "C")
                                                            .charAt(0)
                                                            .toUpperCase()}
                                                    </div>

                                                    <strong>
                                                        {customer.name || "-"}
                                                    </strong>
                                                </div>
                                            </td>

                                            <td>{customer.phone || "-"}</td>

                                            <td>{customer.email || "-"}</td>

                                            <td>
                                                <span
                                                    className={`admin-customer-status ${
                                                        customer.isBlocked
                                                            ? "blocked"
                                                            : "active"
                                                    }`}
                                                >
                                                    {customer.isBlocked
                                                        ? t.blocked
                                                        : t.active}
                                                </span>
                                            </td>

                                            <td>
                                                {formatDate(customer.createdAt)}
                                            </td>

                                            <td>
                                                <div className="admin-customer-actions">
                                                    <button
                                                        type="button"
                                                        className="admin-customer-view-btn"
                                                        onClick={() =>
                                                            viewCustomerDetails(
                                                                customer._id
                                                            )
                                                        }
                                                        title={t.view}
                                                    >
                                                        <Eye size={16} />
                                                    </button>

                                                    <button
                                                        type="button"
                                                        className={`admin-customer-action-btn ${
                                                            customer.isBlocked
                                                                ? "unblock"
                                                                : "block"
                                                        }`}
                                                        onClick={() =>
                                                            handleCustomerStatus(
                                                                customer
                                                            )
                                                        }
                                                        disabled={
                                                            actionLoading ===
                                                            customer._id
                                                        }
                                                    >
                                                        {customer.isBlocked
                                                            ? t.unblock
                                                            : t.block}
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}

                </div>

                {/* =====================================
                    GUEST BOOKINGS SECTION
                ===================================== */}

                <div className="admin-guest-bookings-section">

                    {/* SECTION HEADING */}

                    <div className="admin-guest-section-heading">
                        <div className="admin-guest-section-title">
                            <div className="admin-guest-section-icon">
                                <ClipboardList size={24} />
                            </div>

                            <div>
                                <h2>{t.guestTitle}</h2>
                                <p>{t.guestSubtitle}</p>
                            </div>
                        </div>

                        <span className="admin-guest-total-badge">
                            {totalGuestBookings} {t.totalGuestBookings}
                        </span>
                    </div>

                    {/* GUEST SUMMARY CARD */}

                    <div className="admin-guest-summary-grid">
                        <div className="admin-guest-summary-card">
                            <div className="admin-guest-summary-icon">
                                <ClipboardList size={25} />
                            </div>

                            <div>
                                <p>{t.totalGuestBookings}</p>
                                <h2>{totalGuestBookings}</h2>
                            </div>
                        </div>
                    </div>

                    {/* GUEST SEARCH */}

                    <div className="admin-guest-search-card">
                        <div className="admin-providers-filter-heading">
                            <Search size={19} />
                            <h3>{t.filters}</h3>
                        </div>

                        <div className="admin-guest-search-input">
                            <Search size={19} />

                            <input
                                type="text"
                                placeholder={t.guestSearch}
                                value={guestSearch}
                                onChange={(e) =>
                                    setGuestSearch(e.target.value)
                                }
                            />

                            {guestSearch && (
                                <button
                                    type="button"
                                    onClick={() => setGuestSearch("")}
                                    title={t.close}
                                >
                                    <X size={17} />
                                </button>
                            )}
                        </div>
                    </div>

                    {/* GUEST BOOKINGS TABLE */}

                    <div className="admin-providers-table-card admin-guest-table-card">

                        <div className="admin-providers-table-heading">
                            <div>
                                <h2>{t.guestTitle}</h2>

                                <span>
                                    {guestBookings.length}{" "}
                                    {isSinhala
                                        ? "සොයාගත් Bookings"
                                        : "Bookings Found"}
                                </span>
                            </div>

                            <button
                                type="button"
                                className="admin-guest-refresh-btn"
                                onClick={fetchGuestBookings}
                                disabled={guestLoading}
                                title={t.refresh}
                            >
                                <RefreshCw
                                    size={17}
                                    className={
                                        guestLoading
                                            ? "refresh-spinning"
                                            : ""
                                    }
                                />
                            </button>
                        </div>

                        {guestLoading ? (
                            <div className="admin-providers-loading">
                                <div className="admin-loading-spinner"></div>
                                <p>{t.guestLoading}</p>
                            </div>
                        ) : guestError ? (
                            <div className="admin-providers-error">
                                <AlertCircle size={35} />
                                <p>{guestError}</p>

                                <button
                                    type="button"
                                    onClick={fetchGuestBookings}
                                >
                                    {t.retry}
                                </button>
                            </div>
                        ) : guestBookings.length === 0 ? (
                            <div className="admin-providers-empty admin-guest-empty">
                                <ClipboardList size={44} />
                                <p>{t.noGuestBookings}</p>
                            </div>
                        ) : (
                            <div className="admin-providers-table-wrapper">
                                <table className="admin-providers-table admin-guest-table">
                                    <thead>
                                        <tr>
                                            <th>{t.bookingNumber}</th>
                                            <th>{t.customer}</th>
                                            <th>{t.phone}</th>
                                            <th>{t.provider}</th>
                                            <th>{t.vehicle}</th>
                                            <th>{t.bookingStatus}</th>
                                            <th>{t.bookingDate}</th>
                                            <th>{t.actions}</th>
                                        </tr>
                                    </thead>

                                    <tbody>
                                        {guestBookings.map((booking) => (
                                            <tr key={booking._id}>
                                                <td>
                                                    <div className="admin-guest-booking-number">
                                                        <Hash size={14} />
                                                        <strong>
                                                            {booking.bookingNumber || "-"}
                                                        </strong>
                                                    </div>
                                                </td>

                                                <td>
                                                    <div className="admin-provider-name">
                                                        <div className="admin-provider-avatar guest-avatar">
                                                            {(booking.customerName || "G")
                                                                .charAt(0)
                                                                .toUpperCase()}
                                                        </div>

                                                        <strong>
                                                            {booking.customerName || "-"}
                                                        </strong>
                                                    </div>
                                                </td>

                                                <td>
                                                    {booking.customerPhone || "-"}
                                                </td>

                                                <td>
                                                    {booking.providerName || "-"}
                                                </td>

                                                <td>
                                                    <div className="admin-guest-vehicle-cell">
                                                        <CarFront size={16} />
                                                        <span>
                                                            {booking.vehicleNumber ||
                                                                booking.vehicleType ||
                                                                "-"}
                                                        </span>
                                                    </div>
                                                </td>

                                                <td>
                                                    <span
                                                        className={`admin-guest-status ${getGuestStatusClass(
                                                            booking.status
                                                        )}`}
                                                    >
                                                        {getGuestStatusLabel(
                                                            booking.status
                                                        )}
                                                    </span>
                                                </td>

                                                <td>
                                                    {formatDate(booking.createdAt)}
                                                </td>

                                                <td>
                                                    <button
                                                        type="button"
                                                        className="admin-customer-view-btn"
                                                        onClick={() =>
                                                            viewGuestBookingDetails(
                                                                booking._id
                                                            )
                                                        }
                                                        title={t.view}
                                                    >
                                                        <Eye size={16} />
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                    </div>
                </div>

                {/* =====================================
                    REGISTERED CUSTOMER DETAILS MODAL
                ===================================== */}

                {(detailsLoading || selectedCustomer) && (
                    <div
                        className="admin-customer-modal-overlay"
                        onClick={() => {
                            if (!detailsLoading) {
                                setSelectedCustomer(null);
                            }
                        }}
                    >
                        <div
                            className="admin-customer-modal"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="admin-customer-modal-heading">
                                <div>
                                    <h2>{t.details}</h2>
                                    <p>{selectedCustomer?.name || ""}</p>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setSelectedCustomer(null);
                                    }}
                                    disabled={detailsLoading}
                                >
                                    <X size={20} />
                                </button>
                            </div>

                            {detailsLoading ? (
                                <div className="admin-providers-loading">
                                    <div className="admin-loading-spinner"></div>
                                    <p>{t.loadingDetails}</p>
                                </div>
                            ) : selectedCustomer && (
                                <div className="admin-customer-modal-body">
                                    <div className="admin-customer-detail-avatar">
                                        {(selectedCustomer.name || "C")
                                            .charAt(0)
                                            .toUpperCase()}
                                    </div>

                                    <div className="admin-customer-detail-item">
                                        <Users size={18} />
                                        <div>
                                            <span>{t.name}</span>
                                            <strong>
                                                {selectedCustomer.name || "-"}
                                            </strong>
                                        </div>
                                    </div>

                                    <div className="admin-customer-detail-item">
                                        <Phone size={18} />
                                        <div>
                                            <span>{t.phone}</span>
                                            <strong>
                                                {selectedCustomer.phone || "-"}
                                            </strong>
                                        </div>
                                    </div>

                                    <div className="admin-customer-detail-item">
                                        <Mail size={18} />
                                        <div>
                                            <span>{t.email}</span>
                                            <strong>
                                                {selectedCustomer.email || "-"}
                                            </strong>
                                        </div>
                                    </div>

                                    <div className="admin-customer-detail-item">
                                        <ShieldCheck size={18} />
                                        <div>
                                            <span>{t.phoneVerified}</span>
                                            <strong>
                                                {selectedCustomer.isPhoneVerified
                                                    ? t.verified
                                                    : t.notVerified}
                                            </strong>
                                        </div>
                                    </div>

                                    <div className="admin-customer-detail-item">
                                        <UserCheck size={18} />
                                        <div>
                                            <span>{t.accountStatus}</span>
                                            <strong>
                                                {selectedCustomer.isBlocked
                                                    ? t.blocked
                                                    : t.active}
                                            </strong>
                                        </div>
                                    </div>

                                    <div className="admin-customer-detail-item">
                                        <CalendarDays size={18} />
                                        <div>
                                            <span>{t.joined}</span>
                                            <strong>
                                                {formatDate(
                                                    selectedCustomer.createdAt
                                                )}
                                            </strong>
                                        </div>
                                    </div>

                                    <div className="admin-customer-modal-footer">
                                        <button
                                            type="button"
                                            className={`admin-customer-action-btn ${
                                                selectedCustomer.isBlocked
                                                    ? "unblock"
                                                    : "block"
                                            }`}
                                            onClick={() =>
                                                handleCustomerStatus(
                                                    selectedCustomer
                                                )
                                            }
                                            disabled={
                                                actionLoading ===
                                                selectedCustomer._id
                                            }
                                        >
                                            {selectedCustomer.isBlocked
                                                ? t.unblock
                                                : t.block}
                                        </button>

                                        <button
                                            type="button"
                                            className="admin-customer-close-btn"
                                            onClick={() =>
                                                setSelectedCustomer(null)
                                            }
                                        >
                                            {t.close}
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* =====================================
                    GUEST BOOKING DETAILS MODAL
                ===================================== */}

                {(guestDetailsLoading || selectedGuestBooking) && (
                    <div
                        className="admin-customer-modal-overlay admin-guest-modal-overlay"
                        onClick={() => {
                            if (!guestDetailsLoading) {
                                setSelectedGuestBooking(null);
                            }
                        }}
                    >
                        <div
                            className="admin-customer-modal admin-guest-details-modal"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="admin-customer-modal-heading">
                                <div>
                                    <h2>{t.guestDetails}</h2>

                                    <p>
                                        {selectedGuestBooking?.bookingNumber || ""}
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={() =>
                                        setSelectedGuestBooking(null)
                                    }
                                    disabled={guestDetailsLoading}
                                >
                                    <X size={20} />
                                </button>
                            </div>

                            {guestDetailsLoading ? (
                                <div className="admin-providers-loading">
                                    <div className="admin-loading-spinner"></div>
                                    <p>{t.guestLoading}</p>
                                </div>
                            ) : selectedGuestBooking && (
                                <div className="admin-customer-modal-body">

                                    <div className="admin-guest-details-top">
                                        <div className="admin-guest-detail-avatar">
                                            <UserRound size={30} />
                                        </div>

                                        <div>
                                            <h3>
                                                {selectedGuestBooking.customerName || "-"}
                                            </h3>

                                            <span className="admin-guest-label">
                                                {t.guestCustomer}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="admin-guest-detail-status-row">
                                        <span>{t.bookingStatus}</span>

                                        <span
                                            className={`admin-guest-status ${getGuestStatusClass(
                                                selectedGuestBooking.status
                                            )}`}
                                        >
                                            {getGuestStatusLabel(
                                                selectedGuestBooking.status
                                            )}
                                        </span>
                                    </div>

                                    <div className="admin-guest-detail-divider">
                                        <span>
                                            {isSinhala
                                                ? "පාරිභෝගික විස්තර"
                                                : "Customer Information"}
                                        </span>
                                    </div>

                                    <div className="admin-customer-detail-item">
                                        <Phone size={18} />
                                        <div>
                                            <span>{t.phone}</span>
                                            <strong>
                                                {selectedGuestBooking.customerPhone || "-"}
                                            </strong>
                                        </div>
                                    </div>

                                    <div className="admin-guest-detail-divider">
                                        <span>
                                            {isSinhala
                                                ? "Booking විස්තර"
                                                : "Booking Information"}
                                        </span>
                                    </div>

                                    <div className="admin-customer-detail-item">
                                        <Hash size={18} />
                                        <div>
                                            <span>{t.bookingNumber}</span>
                                            <strong>
                                                {selectedGuestBooking.bookingNumber || "-"}
                                            </strong>
                                        </div>
                                    </div>

                                    <div className="admin-customer-detail-item">
                                        <Wrench size={18} />
                                        <div>
                                            <span>{t.service}</span>
                                            <strong>
                                                {selectedGuestBooking.serviceName || "-"}
                                            </strong>
                                        </div>
                                    </div>

                                    <div className="admin-customer-detail-item">
                                        <UserCheck size={18} />
                                        <div>
                                            <span>{t.provider}</span>
                                            <strong>
                                                {selectedGuestBooking.providerName || "-"}
                                            </strong>
                                        </div>
                                    </div>

                                    <div className="admin-customer-detail-item">
                                        <CarFront size={18} />
                                        <div>
                                            <span>{t.vehicleType}</span>
                                            <strong>
                                                {selectedGuestBooking.vehicleType || "-"}
                                            </strong>
                                        </div>
                                    </div>

                                    <div className="admin-customer-detail-item">
                                        <CarFront size={18} />
                                        <div>
                                            <span>{t.vehicleNumber}</span>
                                            <strong>
                                                {selectedGuestBooking.vehicleNumber || "-"}
                                            </strong>
                                        </div>
                                    </div>

                                    <div className="admin-customer-detail-item">
                                        <AlertCircle size={18} />
                                        <div>
                                            <span>{t.issue}</span>
                                            <strong>
                                                {selectedGuestBooking.issueDescription || "-"}
                                            </strong>
                                        </div>
                                    </div>

                                    <div className="admin-customer-detail-item">
                                        <MapPin size={18} />
                                        <div>
                                            <span>{t.location}</span>
                                            <strong>
                                                {selectedGuestBooking.locationAddress || "-"}
                                            </strong>
                                        </div>
                                    </div>

                                    <div className="admin-customer-detail-item">
                                        <CalendarDays size={18} />
                                        <div>
                                            <span>{t.bookingDate}</span>
                                            <strong>
                                                {formatDateTime(
                                                    selectedGuestBooking.createdAt
                                                )}
                                            </strong>
                                        </div>
                                    </div>

                                    <div className="admin-guest-detail-divider">
                                        <span>
                                            {isSinhala
                                                ? "සේවා සහ ගෙවීම් විස්තර"
                                                : "Service & Payment Information"}
                                        </span>
                                    </div>

                                    <div className="admin-customer-detail-item">
                                        <CheckCircle2 size={18} />
                                        <div>
                                            <span>{t.finalPrice}</span>
                                            <strong>
                                                {selectedGuestBooking.finalPrice !== null &&
                                                selectedGuestBooking.finalPrice !== undefined
                                                    ? `LKR ${Number(
                                                        selectedGuestBooking.finalPrice
                                                    ).toLocaleString("en-US", {
                                                        minimumFractionDigits: 2,
                                                        maximumFractionDigits: 2
                                                    })}`
                                                    : t.notAvailable}
                                            </strong>
                                        </div>
                                    </div>

                                    <div className="admin-customer-detail-item">
                                        <UserRound size={18} />
                                        <div>
                                            <span>{t.employee}</span>
                                            <strong>
                                                {selectedGuestBooking.assignedEmployee?.name ||
                                                    t.notAssigned}
                                            </strong>
                                        </div>
                                    </div>

                                    <div className="admin-customer-detail-item">
                                        <Phone size={18} />
                                        <div>
                                            <span>{t.employeePhone}</span>
                                            <strong>
                                                {selectedGuestBooking.assignedEmployee?.contactNumber ||
                                                    "-"}
                                            </strong>
                                        </div>
                                    </div>

                                    <div className="admin-guest-details-footer">
                                        <button
                                            type="button"
                                            className="admin-customer-close-btn"
                                            onClick={() =>
                                                setSelectedGuestBooking(null)
                                            }
                                        >
                                            {t.close}
                                        </button>
                                    </div>

                                </div>
                            )}
                        </div>
                    </div>
                )}

            </div>
        </DashboardLayout>
    );
}

export default AdminCustomers;