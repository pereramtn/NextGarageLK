
import { useEffect, useMemo, useState } from "react";
import axios from "axios";

import {
    Search,
    RefreshCw,
    Wallet,
    TrendingUp,
    CircleDollarSign,
    AlertCircle,
    Clock,
    CheckCircle,
    XCircle,
    FileText,
    Eye,
    Check,
    X,
    Filter,
    CalendarDays,
    User,
    Loader2,
    Receipt,
    ExternalLink,
    ClipboardList
} from "lucide-react";

import DashboardLayout from "../../components/dashboard/DashboardLayout";
import "./AdminPayments.css";

const API_URL =
    import.meta.env.VITE_API_URL || "http://localhost:5000/api";

function AdminPayments() {
    const [invoices, setInvoices] = useState([]);
    const [pendingPayments, setPendingPayments] = useState([]);
    const [commissionRecords, setCommissionRecords] = useState([]);

    const [commissionSummary, setCommissionSummary] = useState({
        totalCommissionEarned: 0,
        commissionCollected: 0,
        outstandingCommission: 0,
        overdueInvoices: 0,
        overdueAmount: 0,
        totalServiceValue: 0
    });

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("");
    const [activeTab, setActiveTab] = useState("invoices");

    const [selectedPayment, setSelectedPayment] = useState(null);
    const [reviewAction, setReviewAction] = useState("");
    const [adminNote, setAdminNote] = useState("");
    const [reviewLoading, setReviewLoading] = useState(false);
    const [reviewError, setReviewError] = useState("");

    const [selectedInvoice, setSelectedInvoice] = useState(null);

    const [language] = useState(
        localStorage.getItem("nextgarage_language") || "en"
    );

    const isSinhala = language === "si";

    const t = {
        title: isSinhala
            ? "ගෙවීම් සහ කොමිස් කළමනාකරණය"
            : "Payments & Commission",

        subtitle: isSinhala
            ? "සතිපතා කොමිස් ඉන්වොයිස් සහ සේවා සපයන්නන්ගේ ගෙවීම් කළමනාකරණය කරන්න."
            : "Manage weekly commission invoices and provider payments.",

        refresh: isSinhala ? "නැවත ලබාගන්න" : "Refresh",

        totalCommission: isSinhala ? "මුළු කොමිස් මුදල" : "Total Commission",
        collected: isSinhala ? "එකතු කළ කොමිස්" : "Commission Collected",
        outstanding: isSinhala ? "හිඟ කොමිස්" : "Outstanding Commission",
        overdue: isSinhala ? "කල් ඉකුත් වූ ඉන්වොයිස්" : "Overdue Invoices",
        pendingPayments: isSinhala ? "සමාලෝචනයට ඇති ගෙවීම්" : "Pending Payments",

        invoices: isSinhala ? "කොමිස් ඉන්වොයිස්" : "Commission Invoices",
        paymentProofs: isSinhala ? "ගෙවීම් සාක්ෂි" : "Payment Proofs",
        paymentHistory: isSinhala ? "ගෙවීම් ඉතිහාසය" : "Payment History",
        commissionRecords: isSinhala ? "කොමිස් වාර්තා" : "Commission Records",

        search: isSinhala
            ? "ඉන්වොයිස් අංකය හෝ Provider නම සොයන්න..."
            : "Search invoice number or provider...",

        searchRecords: isSinhala
            ? "Booking අංකය හෝ Provider නම සොයන්න..."
            : "Search booking number or provider...",

        all: isSinhala ? "සියල්ල" : "All Statuses",
        unpaid: isSinhala ? "නොගෙවූ" : "Unpaid",
        submitted: isSinhala ? "ගෙවීම් ඉදිරිපත් කර ඇත" : "Payment Submitted",
        partiallyPaid: isSinhala ? "අර්ධ වශයෙන් ගෙවා ඇත" : "Partially Paid",
        paid: isSinhala ? "ගෙවා අවසන්" : "Paid",
        rejected: isSinhala ? "ප්‍රතික්ෂේපිත" : "Rejected",
        overdueStatus: isSinhala ? "කල් ඉකුත් වී ඇත" : "Overdue",

        unbilled: isSinhala ? "බිල්පත් සකස් කර නැත" : "Unbilled",
        invoiced: isSinhala ? "ඉන්වොයිස් නිකුත් කර ඇත" : "Invoiced",
        disputed: isSinhala ? "විවාදයට ලක්ව ඇත" : "Disputed",
        cancelled: isSinhala ? "අවලංගු කර ඇත" : "Cancelled",

        invoiceNumber: isSinhala ? "ඉන්වොයිස් අංකය" : "Invoice Number",
        provider: isSinhala ? "සේවා සපයන්නා" : "Provider",
        period: isSinhala ? "බිල්පත් කාලය" : "Billing Period",
        serviceValue: isSinhala ? "සේවා වටිනාකම" : "Service Value",
        commission: isSinhala ? "කොමිස් මුදල" : "Commission",
        paidAmount: isSinhala ? "ගෙවා ඇති මුදල" : "Paid Amount",
        balance: isSinhala ? "හිඟ මුදල" : "Outstanding",
        dueDate: isSinhala ? "ගෙවිය යුතු දිනය" : "Due Date",
        status: isSinhala ? "තත්ත්වය" : "Status",
        actions: isSinhala ? "ක්‍රියාමාර්ග" : "Actions",

        paymentAmount: isSinhala ? "ගෙවූ මුදල" : "Payment Amount",
        paymentMethod: isSinhala ? "ගෙවීම් ක්‍රමය" : "Payment Method",
        reference: isSinhala ? "ගනුදෙනු යොමු අංකය" : "Payment Reference",
        submittedDate: isSinhala ? "ඉදිරිපත් කළ දිනය" : "Submitted Date",
        proof: isSinhala ? "ගෙවීම් සාක්ෂිය" : "Payment Proof",

        booking: isSinhala ? "Booking අංකය" : "Booking Number",
        commissionRate: isSinhala ? "කොමිස් අනුපාතය" : "Commission Rate",
        confirmedDate: isSinhala ? "තහවුරු කළ දිනය" : "Confirmed Date",
        invoice: isSinhala ? "ඉන්වොයිස්" : "Invoice",

        approve: isSinhala ? "අනුමත කරන්න" : "Approve",
        reject: isSinhala ? "ප්‍රතික්ෂේප කරන්න" : "Reject",
        approveTitle: isSinhala ? "ගෙවීම අනුමත කිරීම" : "Approve Payment",
        rejectTitle: isSinhala ? "ගෙවීම ප්‍රතික්ෂේප කිරීම" : "Reject Payment",

        adminNote: isSinhala ? "Admin සටහන" : "Admin Note",
        notePlaceholder: isSinhala
            ? "අවශ්‍ය නම් සටහනක් ඇතුළත් කරන්න..."
            : "Enter an optional note...",

        rejectPlaceholder: isSinhala
            ? "ප්‍රතික්ෂේප කිරීමට හේතුව ඇතුළත් කරන්න..."
            : "Enter the reason for rejection...",

        confirm: isSinhala ? "තහවුරු කරන්න" : "Confirm",
        cancel: isSinhala ? "අවලංගු කරන්න" : "Cancel",
        close: isSinhala ? "වසන්න" : "Close",

        loading: isSinhala ? "දත්ත ලබාගනිමින්..." : "Loading data...",

        noInvoices: isSinhala
            ? "ඉන්වොයිස් හමු නොවීය."
            : "No commission invoices found.",

        noPayments: isSinhala
            ? "සමාලෝචනය කිරීමට ගෙවීම් නොමැත."
            : "No pending payments found.",

        noHistory: isSinhala
            ? "ගෙවීම් ඉතිහාසයක් නොමැත."
            : "No payment history found.",

        noRecords: isSinhala
            ? "කොමිස් වාර්තා හමු නොවීය."
            : "No commission records found.",

        noProof: isSinhala ? "සාක්ෂියක් නැත" : "No proof available",
        viewProof: isSinhala ? "සාක්ෂිය බලන්න" : "View Proof",
        viewDetails: isSinhala ? "විස්තර බලන්න" : "View Details",

        filter: isSinhala ? "සෙවුම් සහ පෙරහන්" : "Search & Filters",
        retry: isSinhala ? "නැවත උත්සාහ කරන්න" : "Try Again",

        success: isSinhala
            ? "සාර්ථකයි."
            : "Action completed successfully.",

        rejectRequired: isSinhala
            ? "ප්‍රතික්ෂේප කිරීමට හේතුවක් ඇතුළත් කරන්න."
            : "Please enter a rejection reason.",

        error: isSinhala
            ? "දත්ත ලබාගැනීමට නොහැකි විය."
            : "Unable to load commission data.",

        invoiceDetails: isSinhala ? "ඉන්වොයිස් විස්තර" : "Invoice Details",
        paymentDetails: isSinhala ? "ගෙවීම් විස්තර" : "Payment Details",

        issuedDate: isSinhala ? "නිකුත් කළ දිනය" : "Issued Date",
        bookingCount: isSinhala ? "Bookings ගණන" : "Number of Bookings",

        lkr: "LKR"
    };

    // =====================================
    // AUTH HEADERS
    // =====================================

    const getToken = () =>
        localStorage.getItem("nextgarage_token") ||
        sessionStorage.getItem("nextgarage_token");

    const getHeaders = () => ({
        Authorization: `Bearer ${getToken()}`
    });

    // =====================================
    // FORMATTERS
    // =====================================

    const formatMoney = (value) =>
        `LKR ${Number(value || 0).toLocaleString("en-LK", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        })}`;

    const formatDate = (date) => {
        if (!date) return "-";

        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) return "-";

        return parsedDate.toLocaleDateString(
            isSinhala ? "si-LK" : "en-GB",
            {
                day: "2-digit",
                month: "short",
                year: "numeric"
            }
        );
    };

    const getProviderName = (provider) => {
        if (!provider) return "-";

        if (typeof provider === "string") return provider;

        return (
            provider.name ||
            provider.businessName ||
            provider.email ||
            "-"
        );
    };

    const getBookingNumber = (booking) => {
        if (!booking) return "-";

        if (typeof booking === "string") return booking;

        return (
            booking.bookingNumber ||
            booking.bookingId ||
            booking.referenceNumber ||
            booking._id ||
            "-"
        );
    };

    // =====================================
    // STATUS LABELS
    // =====================================

    const getStatusLabel = (status) => {
        const labels = {
            unpaid: t.unpaid,
            payment_submitted: t.submitted,
            partially_paid: t.partiallyPaid,
            paid: t.paid,
            rejected: t.rejected,
            overdue: t.overdueStatus,
            unbilled: t.unbilled,
            invoiced: t.invoiced,
            disputed: t.disputed,
            cancelled: t.cancelled
        };

        return labels[status] || status || "-";
    };

    const getStatusClass = (status) => {
        const classes = {
            unpaid: "unpaid",
            payment_submitted: "submitted",
            partially_paid: "partial",
            paid: "paid",
            rejected: "rejected",
            overdue: "overdue",
            unbilled: "unpaid",
            invoiced: "submitted",
            disputed: "rejected",
            cancelled: "unknown"
        };

        return classes[status] || "unknown";
    };

    // =====================================
    // FETCH COMMISSION DATA
    // =====================================

    const fetchCommissionData = async (showRefresh = false) => {
        try {
            if (showRefresh) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            setError("");

            const token = getToken();

            if (!token) {
                setError(
                    isSinhala
                        ? "Login සැසිය අවසන් වී ඇත. නැවත Login වන්න."
                        : "Your login session has expired. Please log in again."
                );

                return;
            }

            const [
                invoiceResponse,
                paymentResponse,
                summaryResponse,
                recordsResponse
            ] = await Promise.all([
                axios.get(
                    `${API_URL}/admin/commission/invoices`,
                    { headers: getHeaders() }
                ),

                axios.get(
                    `${API_URL}/admin/commission/payments/pending`,
                    { headers: getHeaders() }
                ),

                axios.get(
                    `${API_URL}/admin/commission/summary`,
                    { headers: getHeaders() }
                ),

                axios.get(
                    `${API_URL}/admin/commission/records`,
                    { headers: getHeaders() }
                )
            ]);

            // INVOICES
            if (invoiceResponse.data.success) {
                setInvoices(invoiceResponse.data.invoices || []);
            }

            // PENDING PAYMENTS
            if (paymentResponse.data.success) {
                setPendingPayments(paymentResponse.data.payments || []);
            }

            // COMMISSION SUMMARY
            if (summaryResponse.data.success) {
                const report = summaryResponse.data.report || {};

                setCommissionSummary({
                    totalCommissionEarned:
                        Number(report.totalCommissionEarned || 0),

                    commissionCollected:
                        Number(report.commissionCollected || 0),

                    outstandingCommission:
                        Number(report.outstandingCommission || 0),

                    overdueInvoices:
                        Number(report.overdueInvoices || 0),

                    overdueAmount:
                        Number(report.overdueAmount || 0),

                    totalServiceValue:
                        Number(report.totalServiceValue || 0)
                });
            }

            // COMMISSION RECORDS
            if (recordsResponse.data.success) {
                setCommissionRecords(
                    recordsResponse.data.commissions || []
                );
            }
        } catch (err) {
            console.error(
                "Fetch commission data error:",
                err.response?.data || err.message
            );

            setError(err.response?.data?.message || t.error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        fetchCommissionData();

        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // =====================================
    // SUMMARY
    // =====================================

    const summary = useMemo(() => {
        return {
            totalCommission:
                Number(commissionSummary.totalCommissionEarned || 0),

            collected:
                Number(commissionSummary.commissionCollected || 0),

            outstanding:
                Number(commissionSummary.outstandingCommission || 0),

            overdue:
                Number(commissionSummary.overdueInvoices || 0)
        };
    }, [commissionSummary]);

    // =====================================
    // FILTER INVOICES
    // =====================================

    const filteredInvoices = useMemo(() => {
        return invoices.filter((invoice) => {
            const providerName = getProviderName(invoice.provider);

            const searchText = [
                invoice.invoiceNumber,
                providerName
            ].join(" ").toLowerCase();

            const matchesSearch =
                searchText.includes(search.toLowerCase());

            const matchesStatus =
                !statusFilter || invoice.status === statusFilter;

            const matchesTab =
                activeTab !== "history" ||
                ["paid", "partially_paid"].includes(invoice.status);

            return matchesSearch && matchesStatus && matchesTab;
        });
    }, [invoices, search, statusFilter, activeTab]);

    // =====================================
    // FILTER COMMISSION RECORDS
    // =====================================

    const filteredCommissionRecords = useMemo(() => {
        return commissionRecords.filter((record) => {
            const providerName = getProviderName(record.provider);
            const bookingNumber = getBookingNumber(record.booking);

            const searchText = [
                providerName,
                bookingNumber,
                record.invoice?.invoiceNumber
            ].join(" ").toLowerCase();

            const matchesSearch =
                searchText.includes(search.toLowerCase());

            const matchesStatus =
                !statusFilter || record.status === statusFilter;

            return matchesSearch && matchesStatus;
        });
    }, [commissionRecords, search, statusFilter]);

    // =====================================
    // PAYMENT REVIEW
    // =====================================

    const openReviewModal = (payment, action) => {
        setSelectedPayment(payment);
        setReviewAction(action);
        setAdminNote("");
        setReviewError("");
    };

    const closeReviewModal = () => {
        if (reviewLoading) return;

        setSelectedPayment(null);
        setReviewAction("");
        setAdminNote("");
        setReviewError("");
    };

    const submitPaymentReview = async () => {
        if (!selectedPayment) return;

        if (reviewAction === "reject" && !adminNote.trim()) {
            setReviewError(t.rejectRequired);
            return;
        }

        try {
            setReviewLoading(true);
            setReviewError("");

            const endpoint =
                reviewAction === "approve" ? "approve" : "reject";

            const paymentId =
                selectedPayment._id || selectedPayment.id;

            const response = await axios.patch(
                `${API_URL}/admin/commission/payments/${paymentId}/${endpoint}`,
                {
                    adminNote: adminNote.trim()
                },
                {
                    headers: getHeaders()
                }
            );

            if (response.data.success) {
                closeReviewModal();

                await fetchCommissionData(true);

                alert(response.data.message || t.success);
            } else {
                setReviewError(response.data.message || t.error);
            }
        } catch (err) {
            console.error(
                "Commission payment review error:",
                err.response?.data || err.message
            );

            setReviewError(
                err.response?.data?.message || t.error
            );
        } finally {
            setReviewLoading(false);
        }
    };

    // =====================================
    // PAYMENT PROOF
    // =====================================

    const openPaymentProof = (proof) => {
        if (!proof) return;

        const baseURL = API_URL.replace(/\/api\/?$/, "");

        const proofURL = proof.startsWith("http")
            ? proof
            : `${baseURL}${proof.startsWith("/") ? "" : "/"}${proof}`;

        window.open(
            proofURL,
            "_blank",
            "noopener,noreferrer"
        );
    };

    // =====================================
    // TAB CHANGE
    // =====================================

    const changeTab = (tab) => {
        setActiveTab(tab);
        setStatusFilter("");
        setSearch("");
    };

    // =====================================
    // RENDER
    // =====================================

    return (
        <DashboardLayout role="admin" pageTitle={t.title}>
            <div className="admin-payments-page">

                {/* PAGE HEADING */}

                <div className="admin-payments-heading">
                    <div>
                        <h1>{t.title}</h1>
                        <p>{t.subtitle}</p>
                    </div>

                    <button
                        type="button"
                        className="admin-payments-refresh"
                        onClick={() => fetchCommissionData(true)}
                        disabled={loading || refreshing}
                    >
                        <RefreshCw
                            size={18}
                            className={
                                refreshing
                                    ? "admin-payment-spinning"
                                    : ""
                            }
                        />

                        <span>{t.refresh}</span>
                    </button>
                </div>

                {/* SUMMARY CARDS */}

                <div className="admin-payment-summary-grid">

                    <div className="admin-payment-summary-card total">
                        <div className="payment-summary-icon">
                            <CircleDollarSign size={25} />
                        </div>

                        <div>
                            <p>{t.totalCommission}</p>
                            <h2>
                                {formatMoney(summary.totalCommission)}
                            </h2>
                        </div>
                    </div>

                    <div className="admin-payment-summary-card collected">
                        <div className="payment-summary-icon">
                            <TrendingUp size={25} />
                        </div>

                        <div>
                            <p>{t.collected}</p>
                            <h2>
                                {formatMoney(summary.collected)}
                            </h2>
                        </div>
                    </div>

                    <div className="admin-payment-summary-card outstanding">
                        <div className="payment-summary-icon">
                            <Wallet size={25} />
                        </div>

                        <div>
                            <p>{t.outstanding}</p>
                            <h2>
                                {formatMoney(summary.outstanding)}
                            </h2>
                        </div>
                    </div>

                    <div className="admin-payment-summary-card overdue">
                        <div className="payment-summary-icon">
                            <AlertCircle size={25} />
                        </div>

                        <div>
                            <p>{t.overdue}</p>
                            <h2>{summary.overdue}</h2>
                        </div>
                    </div>

                </div>

                {/* PENDING PAYMENT NOTICE */}

                <div className="admin-payment-pending-banner">
                    <div className="admin-payment-pending-icon">
                        <Clock size={23} />
                    </div>

                    <div>
                        <h3>{t.pendingPayments}</h3>

                        <p>
                            {isSinhala
                                ? "Admin විසින් පරීක්ෂා කර අනුමත කළ යුතු ගෙවීම්."
                                : "Payments waiting for admin verification and approval."}
                        </p>
                    </div>

                    <strong>{pendingPayments.length}</strong>
                </div>

                {/* TABS */}

                <div className="admin-payment-tabs">

                    <button
                        type="button"
                        className={
                            activeTab === "invoices" ? "active" : ""
                        }
                        onClick={() => changeTab("invoices")}
                    >
                        <Receipt size={17} />
                        {t.invoices}
                        <span>{invoices.length}</span>
                    </button>

                    <button
                        type="button"
                        className={
                            activeTab === "pending" ? "active" : ""
                        }
                        onClick={() => changeTab("pending")}
                    >
                        <Clock size={17} />
                        {t.paymentProofs}
                        <span>{pendingPayments.length}</span>
                    </button>

                    <button
                        type="button"
                        className={
                            activeTab === "history" ? "active" : ""
                        }
                        onClick={() => changeTab("history")}
                    >
                        <FileText size={17} />
                        {t.paymentHistory}
                    </button>

                    <button
                        type="button"
                        className={
                            activeTab === "records" ? "active" : ""
                        }
                        onClick={() => changeTab("records")}
                    >
                        <ClipboardList size={17} />
                        {t.commissionRecords}
                        <span>{commissionRecords.length}</span>
                    </button>

                </div>

                {/* SEARCH & FILTERS */}

                {activeTab !== "pending" && (
                    <div className="admin-payments-filter-card">

                        <div className="admin-payments-filter-heading">
                            <Filter size={19} />
                            <h3>{t.filter}</h3>
                        </div>

                        <div className="admin-payments-filter-grid">

                            <div className="admin-payments-search">
                                <Search size={19} />

                                <input
                                    type="text"
                                    value={search}
                                    onChange={(e) =>
                                        setSearch(e.target.value)
                                    }
                                    placeholder={
                                        activeTab === "records"
                                            ? t.searchRecords
                                            : t.search
                                    }
                                />
                            </div>

                            <select
                                value={statusFilter}
                                onChange={(e) =>
                                    setStatusFilter(e.target.value)
                                }
                            >
                                <option value="">{t.all}</option>

                                {activeTab === "records" ? (
                                    <>
                                        <option value="unbilled">
                                            {t.unbilled}
                                        </option>

                                        <option value="invoiced">
                                            {t.invoiced}
                                        </option>

                                        <option value="paid">
                                            {t.paid}
                                        </option>

                                        <option value="disputed">
                                            {t.disputed}
                                        </option>

                                        <option value="cancelled">
                                            {t.cancelled}
                                        </option>
                                    </>
                                ) : (
                                    <>
                                        <option value="unpaid">
                                            {t.unpaid}
                                        </option>

                                        <option value="payment_submitted">
                                            {t.submitted}
                                        </option>

                                        <option value="partially_paid">
                                            {t.partiallyPaid}
                                        </option>

                                        <option value="paid">
                                            {t.paid}
                                        </option>

                                        <option value="overdue">
                                            {t.overdueStatus}
                                        </option>

                                        <option value="rejected">
                                            {t.rejected}
                                        </option>
                                    </>
                                )}
                            </select>

                        </div>
                    </div>
                )}

                {/* MAIN TABLE CARD */}

                <div className="admin-payments-table-card">

                    <div className="admin-payments-table-heading">
                        <div>
                            <h2>
                                {activeTab === "pending"
                                    ? t.paymentProofs
                                    : activeTab === "history"
                                        ? t.paymentHistory
                                        : activeTab === "records"
                                            ? t.commissionRecords
                                            : t.invoices}
                            </h2>

                            <span>
                                {activeTab === "pending"
                                    ? `${pendingPayments.length} ${t.pendingPayments}`
                                    : activeTab === "records"
                                        ? `${filteredCommissionRecords.length} ${t.commissionRecords}`
                                        : `${filteredInvoices.length} ${t.invoices}`}
                            </span>
                        </div>
                    </div>

                    {loading ? (
                        <div className="admin-payments-loading">
                            <div className="admin-payments-spinner"></div>
                            <p>{t.loading}</p>
                        </div>
                    ) : error ? (
                        <div className="admin-payments-error">
                            <AlertCircle size={36} />
                            <p>{error}</p>

                            <button onClick={() => fetchCommissionData()}>
                                {t.retry}
                            </button>
                        </div>
                    ) : (
                        <>
                            {/* ================================= */}
                            {/* PENDING PAYMENTS */}
                            {/* ================================= */}

                            {activeTab === "pending" && (
                                pendingPayments.length === 0 ? (
                                    <div className="admin-payments-empty">
                                        <CheckCircle size={43} />
                                        <p>{t.noPayments}</p>
                                    </div>
                                ) : (
                                    <div className="admin-payments-table-wrapper">
                                        <table className="admin-payments-table">

                                            <thead>
                                                <tr>
                                                    <th>{t.provider}</th>
                                                    <th>{t.invoiceNumber}</th>
                                                    <th>{t.paymentAmount}</th>
                                                    <th>{t.paymentMethod}</th>
                                                    <th>{t.reference}</th>
                                                    <th>{t.submittedDate}</th>
                                                    <th>{t.proof}</th>
                                                    <th>{t.actions}</th>
                                                </tr>
                                            </thead>

                                            <tbody>
                                                {pendingPayments.map((payment) => (
                                                    <tr key={payment._id}>
                                                        <td>
                                                            <div className="admin-payment-provider">
                                                                <div className="admin-payment-avatar">
                                                                    <User size={17} />
                                                                </div>

                                                                <strong>
                                                                    {getProviderName(payment.provider)}
                                                                </strong>
                                                            </div>
                                                        </td>

                                                        <td>
                                                            {payment.invoice?.invoiceNumber ||
                                                                payment.invoiceNumber ||
                                                                "-"}
                                                        </td>

                                                        <td className="payment-amount">
                                                            {formatMoney(payment.amount)}
                                                        </td>

                                                        <td>
                                                            {payment.paymentMethod === "bank_transfer"
                                                                ? (
                                                                    isSinhala
                                                                        ? "බැංකු හුවමාරුව"
                                                                        : "Bank Transfer"
                                                                )
                                                                : payment.paymentMethod || "-"}
                                                        </td>

                                                        <td>
                                                            {payment.paymentReference || "-"}
                                                        </td>

                                                        <td>
                                                            {formatDate(payment.submittedAt)}
                                                        </td>

                                                        <td>
                                                            {payment.paymentProof ? (
                                                                <button
                                                                    type="button"
                                                                    className="payment-proof-btn"
                                                                    onClick={() =>
                                                                        openPaymentProof(payment.paymentProof)
                                                                    }
                                                                >
                                                                    <Eye size={15} />
                                                                    {t.viewProof}
                                                                    <ExternalLink size={13} />
                                                                </button>
                                                            ) : (
                                                                <span className="payment-no-proof">
                                                                    {t.noProof}
                                                                </span>
                                                            )}
                                                        </td>

                                                        <td>
                                                            <div className="admin-payment-actions">

                                                                <button
                                                                    type="button"
                                                                    className="payment-action-btn approve"
                                                                    title={t.approve}
                                                                    onClick={() =>
                                                                        openReviewModal(payment, "approve")
                                                                    }
                                                                >
                                                                    <Check size={17} />
                                                                </button>

                                                                <button
                                                                    type="button"
                                                                    className="payment-action-btn reject"
                                                                    title={t.reject}
                                                                    onClick={() =>
                                                                        openReviewModal(payment, "reject")
                                                                    }
                                                                >
                                                                    <X size={17} />
                                                                </button>

                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>

                                        </table>
                                    </div>
                                )
                            )}

                            {/* ================================= */}
                            {/* COMMISSION RECORDS */}
                            {/* ================================= */}

                            {activeTab === "records" && (
                                filteredCommissionRecords.length === 0 ? (
                                    <div className="admin-payments-empty">
                                        <ClipboardList size={43} />
                                        <p>{t.noRecords}</p>
                                    </div>
                                ) : (
                                    <div className="admin-payments-table-wrapper">
                                        <table className="admin-payments-table">

                                            <thead>
                                                <tr>
                                                    <th>{t.booking}</th>
                                                    <th>{t.provider}</th>
                                                    <th>{t.serviceValue}</th>
                                                    <th>{t.commissionRate}</th>
                                                    <th>{t.commission}</th>
                                                    <th>{t.confirmedDate}</th>
                                                    <th>{t.invoice}</th>
                                                    <th>{t.status}</th>
                                                </tr>
                                            </thead>

                                            <tbody>
                                                {filteredCommissionRecords.map((record) => (
                                                    <tr key={record._id}>

                                                        <td>
                                                            <strong className="payment-invoice-number">
                                                                {getBookingNumber(record.booking)}
                                                            </strong>
                                                        </td>

                                                        <td>
                                                            <div className="admin-payment-provider">
                                                                <div className="admin-payment-avatar">
                                                                    <User size={17} />
                                                                </div>

                                                                <strong>
                                                                    {getProviderName(record.provider)}
                                                                </strong>
                                                            </div>
                                                        </td>

                                                        <td>
                                                            {formatMoney(record.servicePrice)}
                                                        </td>

                                                        <td>
                                                            <strong>
                                                                {Number(record.commissionRate || 0)}%
                                                            </strong>
                                                        </td>

                                                        <td className="payment-amount">
                                                            {formatMoney(record.commissionAmount)}
                                                        </td>

                                                        <td>
                                                            {formatDate(record.confirmedAt)}
                                                        </td>

                                                        <td>
                                                            {record.invoice?.invoiceNumber || "-"}
                                                        </td>

                                                        <td>
                                                            <span
                                                                className={`admin-payment-status ${getStatusClass(record.status)}`}
                                                            >
                                                                {getStatusLabel(record.status)}
                                                            </span>
                                                        </td>

                                                    </tr>
                                                ))}
                                            </tbody>

                                        </table>
                                    </div>
                                )
                            )}

                            {/* ================================= */}
                            {/* INVOICES AND PAYMENT HISTORY */}
                            {/* ================================= */}

                            {(activeTab === "invoices" ||
                                activeTab === "history") && (

                                filteredInvoices.length === 0 ? (
                                    <div className="admin-payments-empty">
                                        <FileText size={43} />

                                        <p>
                                            {activeTab === "history"
                                                ? t.noHistory
                                                : t.noInvoices}
                                        </p>
                                    </div>
                                ) : (
                                    <div className="admin-payments-table-wrapper">
                                        <table className="admin-payments-table">

                                            <thead>
                                                <tr>
                                                    <th>{t.invoiceNumber}</th>
                                                    <th>{t.provider}</th>
                                                    <th>{t.period}</th>
                                                    <th>{t.serviceValue}</th>
                                                    <th>{t.commission}</th>
                                                    <th>{t.paidAmount}</th>
                                                    <th>{t.balance}</th>
                                                    <th>{t.dueDate}</th>
                                                    <th>{t.status}</th>
                                                    <th>{t.actions}</th>
                                                </tr>
                                            </thead>

                                            <tbody>
                                                {filteredInvoices.map((invoice) => (
                                                    <tr key={invoice._id}>

                                                        <td>
                                                            <strong className="payment-invoice-number">
                                                                {invoice.invoiceNumber || "-"}
                                                            </strong>
                                                        </td>

                                                        <td>
                                                            <div className="admin-payment-provider">
                                                                <div className="admin-payment-avatar">
                                                                    <User size={17} />
                                                                </div>

                                                                <strong>
                                                                    {getProviderName(invoice.provider)}
                                                                </strong>
                                                            </div>
                                                        </td>

                                                        <td>
                                                            <div className="payment-period">
                                                                <CalendarDays size={14} />

                                                                {formatDate(invoice.periodStart)}

                                                                <span>-</span>

                                                                {formatDate(invoice.periodEnd)}
                                                            </div>
                                                        </td>

                                                        <td>
                                                            {formatMoney(invoice.totalServiceValue)}
                                                        </td>

                                                        <td className="payment-amount">
                                                            {formatMoney(invoice.totalCommission)}
                                                        </td>

                                                        <td className="payment-collected">
                                                            {formatMoney(invoice.paidAmount)}
                                                        </td>

                                                        <td className="payment-outstanding">
                                                            {formatMoney(invoice.outstandingAmount)}
                                                        </td>

                                                        <td>
                                                            {formatDate(invoice.dueDate)}
                                                        </td>

                                                        <td>
                                                            <span
                                                                className={`admin-payment-status ${getStatusClass(invoice.status)}`}
                                                            >
                                                                {getStatusLabel(invoice.status)}
                                                            </span>
                                                        </td>

                                                        <td>
                                                            <button
                                                                type="button"
                                                                className="payment-action-btn view"
                                                                title={t.viewDetails}
                                                                onClick={() =>
                                                                    setSelectedInvoice(invoice)
                                                                }
                                                            >
                                                                <Eye size={16} />
                                                            </button>
                                                        </td>

                                                    </tr>
                                                ))}
                                            </tbody>

                                        </table>
                                    </div>
                                )
                            )}

                        </>
                    )}
                </div>

                {/* ================================= */}
                {/* PAYMENT REVIEW MODAL */}
                {/* ================================= */}

                {selectedPayment && (
                    <div
                        className="admin-payment-modal-overlay"
                        onMouseDown={(e) => {
                            if (e.target === e.currentTarget) {
                                closeReviewModal();
                            }
                        }}
                    >
                        <div className="admin-payment-modal">

                            <div className="admin-payment-modal-header">
                                <div>
                                    <h2>
                                        {reviewAction === "approve"
                                            ? t.approveTitle
                                            : t.rejectTitle}
                                    </h2>

                                    <p>
                                        {getProviderName(selectedPayment.provider)}
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={closeReviewModal}
                                    disabled={reviewLoading}
                                >
                                    <X size={21} />
                                </button>
                            </div>

                            <div className="admin-payment-modal-body">

                                <div className="payment-review-info">

                                    <div>
                                        <label>{t.paymentAmount}</label>
                                        <strong>
                                            {formatMoney(selectedPayment.amount)}
                                        </strong>
                                    </div>

                                    <div>
                                        <label>{t.reference}</label>
                                        <strong>
                                            {selectedPayment.paymentReference || "-"}
                                        </strong>
                                    </div>

                                    <div>
                                        <label>{t.paymentMethod}</label>
                                        <strong>
                                            {selectedPayment.paymentMethod || "-"}
                                        </strong>
                                    </div>

                                </div>

                                {selectedPayment.paymentProof && (
                                    <button
                                        type="button"
                                        className="payment-proof-preview"
                                        onClick={() =>
                                            openPaymentProof(selectedPayment.paymentProof)
                                        }
                                    >
                                        <FileText size={19} />
                                        {t.viewProof}
                                        <ExternalLink size={15} />
                                    </button>
                                )}

                                <div className="payment-admin-note">

                                    <label>
                                        {t.adminNote}
                                        {reviewAction === "reject" ? " *" : ""}
                                    </label>

                                    <textarea
                                        value={adminNote}
                                        onChange={(e) =>
                                            setAdminNote(e.target.value)
                                        }
                                        placeholder={
                                            reviewAction === "reject"
                                                ? t.rejectPlaceholder
                                                : t.notePlaceholder
                                        }
                                        maxLength={500}
                                        rows={4}
                                    />

                                    <small>
                                        {adminNote.length}/500
                                    </small>

                                </div>

                                {reviewError && (
                                    <div className="admin-payment-review-error">
                                        <AlertCircle size={17} />
                                        {reviewError}
                                    </div>
                                )}

                            </div>

                            <div className="admin-payment-modal-footer">

                                <button
                                    type="button"
                                    className="payment-modal-cancel"
                                    onClick={closeReviewModal}
                                    disabled={reviewLoading}
                                >
                                    {t.cancel}
                                </button>

                                <button
                                    type="button"
                                    className={`payment-modal-confirm ${reviewAction}`}
                                    onClick={submitPaymentReview}
                                    disabled={reviewLoading}
                                >
                                    {reviewLoading ? (
                                        <Loader2
                                            size={17}
                                            className="admin-payment-spinning"
                                        />
                                    ) : reviewAction === "approve" ? (
                                        <CheckCircle size={17} />
                                    ) : (
                                        <XCircle size={17} />
                                    )}

                                    {reviewLoading
                                        ? (
                                            isSinhala
                                                ? "කරමින්..."
                                                : "Processing..."
                                        )
                                        : reviewAction === "approve"
                                            ? t.approve
                                            : t.reject}
                                </button>

                            </div>
                        </div>
                    </div>
                )}

                {/* ================================= */}
                {/* INVOICE DETAILS MODAL */}
                {/* ================================= */}

                {selectedInvoice && (
                    <div
                        className="admin-payment-modal-overlay"
                        onMouseDown={(e) => {
                            if (e.target === e.currentTarget) {
                                setSelectedInvoice(null);
                            }
                        }}
                    >
                        <div className="admin-payment-modal invoice-details-modal">

                            <div className="admin-payment-modal-header">
                                <div>
                                    <h2>{t.invoiceDetails}</h2>
                                    <p>{selectedInvoice.invoiceNumber}</p>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => setSelectedInvoice(null)}
                                >
                                    <X size={21} />
                                </button>
                            </div>

                            <div className="admin-payment-modal-body">

                                <div className="invoice-details-grid">

                                    <div>
                                        <label>{t.provider}</label>
                                        <strong>
                                            {getProviderName(selectedInvoice.provider)}
                                        </strong>
                                    </div>

                                    <div>
                                        <label>{t.invoiceNumber}</label>
                                        <strong>
                                            {selectedInvoice.invoiceNumber || "-"}
                                        </strong>
                                    </div>

                                    <div>
                                        <label>{t.period}</label>
                                        <strong>
                                            {formatDate(selectedInvoice.periodStart)}
                                            {" - "}
                                            {formatDate(selectedInvoice.periodEnd)}
                                        </strong>
                                    </div>

                                    <div>
                                        <label>{t.issuedDate}</label>
                                        <strong>
                                            {formatDate(selectedInvoice.issuedAt)}
                                        </strong>
                                    </div>

                                    <div>
                                        <label>{t.dueDate}</label>
                                        <strong>
                                            {formatDate(selectedInvoice.dueDate)}
                                        </strong>
                                    </div>

                                    <div>
                                        <label>{t.commissionRate}</label>
                                        <strong>
                                            {selectedInvoice.commissionRate ?? "-"}%
                                        </strong>
                                    </div>

                                    <div>
                                        <label>{t.serviceValue}</label>
                                        <strong>
                                            {formatMoney(selectedInvoice.totalServiceValue)}
                                        </strong>
                                    </div>

                                    <div>
                                        <label>{t.commission}</label>
                                        <strong className="invoice-highlight">
                                            {formatMoney(selectedInvoice.totalCommission)}
                                        </strong>
                                    </div>

                                    <div>
                                        <label>{t.paidAmount}</label>
                                        <strong>
                                            {formatMoney(selectedInvoice.paidAmount)}
                                        </strong>
                                    </div>

                                    <div>
                                        <label>{t.balance}</label>
                                        <strong className="invoice-balance">
                                            {formatMoney(selectedInvoice.outstandingAmount)}
                                        </strong>
                                    </div>

                                    <div>
                                        <label>{t.bookingCount}</label>
                                        <strong>
                                            {selectedInvoice.bookings?.length || 0}
                                        </strong>
                                    </div>

                                    <div>
                                        <label>{t.status}</label>

                                        <span
                                            className={`admin-payment-status ${getStatusClass(selectedInvoice.status)}`}
                                        >
                                            {getStatusLabel(selectedInvoice.status)}
                                        </span>
                                    </div>

                                </div>

                                {selectedInvoice.adminNote && (
                                    <div className="invoice-admin-note">
                                        <strong>{t.adminNote}</strong>
                                        <p>{selectedInvoice.adminNote}</p>
                                    </div>
                                )}

                            </div>

                            <div className="admin-payment-modal-footer">
                                <button
                                    type="button"
                                    className="payment-modal-cancel"
                                    onClick={() => setSelectedInvoice(null)}
                                >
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

export default AdminPayments;
