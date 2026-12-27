
import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";

import {
    BarChart3,
    Users,
    UserCheck,
    CalendarCheck,
    Wallet,
    RefreshCw,
    FileBarChart,
    TrendingUp,
    Clock,
    CheckCircle,
    XCircle,
    AlertCircle,
    Search,
    Download
} from "lucide-react";

import {
    ResponsiveContainer,
    AreaChart,
    Area,
    CartesianGrid,
    XAxis,
    YAxis,
    Tooltip,
    PieChart,
    Pie,
    Cell,
    Legend
} from "recharts";

import DashboardLayout from "../../components/dashboard/DashboardLayout";
import "./AdminReports.css";

// =========================================
// CONFIGURATION
// =========================================

const API_URL = (
    import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");

const COLORS = [
    "#010038",
    "#A3E635",
    "#EAB308",
    "#DC2626",
    "#64748B"
];

const getToken = () =>
    localStorage.getItem("nextgarage_token") ||
    sessionStorage.getItem("nextgarage_token");

const initialFilters = {
    from: "",
    to: "",
    reportType: "all",
    bookingStatus: "",
    providerStatus: "",
    search: ""
};

// =========================================
// HELPERS
// =========================================

const normalizeGrowth = (items, type = "count") => {
    if (!Array.isArray(items)) return [];

    return items
        .map((item) => {
            const rawDate =
                item.date ||
                item._id ||
                item.month ||
                "";

            const value =
                type === "earned"
                    ? Number(
                        item.earned ??
                        item.totalEarned ??
                        item.commissionAmount ??
                        item.total ??
                        0
                    )
                    : Number(
                        item.count ??
                        item.total ??
                        item.totalBookings ??
                        item.value ??
                        0
                    );

            return {
                ...item,
                date: String(rawDate),
                month: String(item.month || rawDate),
                count: value,
                earned: value
            };
        })
        .filter((item) => item.date || item.month)
        .sort((a, b) => a.date.localeCompare(b.date));
};

const formatCurrency = (value) =>
    `Rs. ${Number(value || 0).toLocaleString("en-LK", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    })}`;

const formatDate = (value) => {
    if (!value) return "-";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return String(value);
    }

    return date.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
};

// =========================================
// STAT CARD
// =========================================

const StatCard = ({
    title,
    value,
    icon: Icon,
    color,
    subtitle
}) => (
    <div className="report-stat-card">
        <div className={`report-stat-icon ${color}`}>
            <Icon size={23} />
        </div>

        <div className="report-stat-content">
            <p>{title}</p>
            <h3>{value ?? 0}</h3>
            {subtitle && <span>{subtitle}</span>}
        </div>
    </div>
);

// =========================================
// EMPTY CHART
// =========================================

const EmptyChart = ({ message }) => (
    <div className="report-empty-chart">
        <BarChart3 size={35} />
        <p>
            {message || "No report data available for this period."}
        </p>
    </div>
);

// =========================================
// ADMIN REPORTS
// =========================================

function AdminReports() {
    const [filters, setFilters] = useState(initialFilters);

    const [report, setReport] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [generatedAt, setGeneratedAt] = useState(null);

    const isSinhala =
        localStorage.getItem("nextgarage_language") === "si";

    const t = (english, sinhala) =>
        isSinhala ? sinhala : english;

    // =====================================
    // FETCH REPORTS
    // =====================================

    const fetchReports = useCallback(async (selectedFilters) => {
        const token = getToken();

        if (!token) {
            setError(
                t(
                    "Your login session has expired. Please login again.",
                    "ඔබගේ login session එක කල් ඉකුත් වී ඇත. නැවත login වන්න."
                )
            );
            return;
        }

        try {
            setLoading(true);
            setError("");
            setSuccess("");

            const params = Object.fromEntries(
                Object.entries(selectedFilters).filter(
                    ([, value]) => value !== "" && value !== null
                )
            );

            const response = await axios.get(
                `${API_URL}/admin/reports`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    },
                    params
                }
            );

            const responseData =
                response.data?.data || response.data;

            if (
                response.data?.success === false ||
                !responseData
            ) {
                throw new Error(
                    response.data?.message ||
                    "Failed to generate report."
                );
            }

            setReport(responseData);
            setGeneratedAt(new Date());

            setSuccess(
                t(
                    "Report generated successfully.",
                    "වාර්තාව සාර්ථකව සකස් කරන ලදී."
                )
            );
        } catch (err) {
            console.error("Admin Reports Error:", err);

            setError(
                err.response?.data?.message ||
                err.message ||
                t(
                    "Unable to generate report. Please try again.",
                    "වාර්තාව සකස් කිරීමට නොහැක. නැවත උත්සාහ කරන්න."
                )
            );
        } finally {
            setLoading(false);
        }
    }, [isSinhala]);

    // =====================================
    // INITIAL LOAD
    // =====================================

    useEffect(() => {
        fetchReports(initialFilters);
    }, [fetchReports]);

    // =====================================
    // FILTER HANDLERS
    // =====================================

    const updateFilter = (name, value) => {
        setFilters((previous) => ({
            ...previous,
            [name]: value
        }));
    };

    const handleGenerate = (e) => {
        e.preventDefault();
        fetchReports(filters);
    };

    const handleReset = () => {
        setFilters(initialFilters);
        fetchReports(initialFilters);
    };

    // =====================================
    // NORMALIZED CHART DATA
    // =====================================

    const customerGrowth = useMemo(
        () => normalizeGrowth(report?.charts?.customerGrowth),
        [report]
    );

    const providerGrowth = useMemo(
        () => normalizeGrowth(report?.charts?.providerGrowth),
        [report]
    );

    const bookingGrowth = useMemo(
        () => normalizeGrowth(report?.charts?.bookingGrowth),
        [report]
    );

    const commissionGrowth = useMemo(
        () => normalizeGrowth(
            report?.charts?.commissionGrowth,
            "earned"
        ),
        [report]
    );

    // =====================================
    // SUMMARY DATA
    // =====================================

    const customer = report?.summary?.customers || {};
    const provider = report?.summary?.providers || {};
    const booking = report?.summary?.bookings || {};
    const commission = report?.summary?.commissions || {};

    // =====================================
    // BOOKING STATUS PIE CHART
    // =====================================

    const bookingStatusData = useMemo(() => {
        const data = report?.summary?.bookings || {};

        return [
            {
                name: "Pending",
                value: Number(data.pending || 0)
            },
            {
                name: "Accepted",
                value: Number(data.accepted || 0)
            },
            {
                name: "Completed",
                value: Number(data.completed || 0)
            },
            {
                name: "Cancelled",
                value: Number(data.cancelled || 0)
            },
            {
                name: "Rejected",
                value: Number(data.rejected || 0)
            },
            {
                name: "Other",
                value: Number(data.other || 0)
            }
        ].filter((item) => item.value > 0);
    }, [report]);

    // =====================================
    // CSV EXPORT
    // =====================================

    const downloadCSV = () => {
        if (!report) return;

        const rows = [
            ["Next Garage LK - Admin Report"],
            ["Generated At", generatedAt?.toLocaleString() || ""],
            ["Report Type", filters.reportType],
            ["From", filters.from || "All"],
            ["To", filters.to || "All"],
            [],
            ["Category", "Metric", "Value"],

            ["Customers", "Total", customer.total || 0],
            ["Customers", "Active", customer.active || 0],
            ["Customers", "Blocked", customer.blocked || 0],

            ["Providers", "Total", provider.total || 0],
            ["Providers", "Approved", provider.approved || 0],
            ["Providers", "Pending", provider.pending || 0],
            ["Providers", "Rejected", provider.rejected || 0],

            ["Bookings", "Total", booking.total || 0],
            ["Bookings", "Completed", booking.completed || 0],
            ["Bookings", "Cancelled", booking.cancelled || 0],

            ["Commissions", "Earned", commission.earned || 0],
            ["Commissions", "Collected", commission.collected || 0],
            ["Commissions", "Outstanding", commission.outstanding || 0],
            ["Commissions", "Overdue", commission.overdue || 0]
        ];

        const csv = rows
            .map((row) =>
                row
                    .map((value) =>
                        `"${String(value ?? "").replace(/"/g, '""')}"`
                    )
                    .join(",")
            )
            .join("\n");

        const blob = new Blob(
            ["\uFEFF" + csv],
            { type: "text/csv;charset=utf-8;" }
        );

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = `NextGarageLK_Report_${new Date()
            .toISOString()
            .slice(0, 10)}.csv`;

        document.body.appendChild(link);
        link.click();
        link.remove();

        URL.revokeObjectURL(url);
    };

    // =====================================
    // GROWTH CHART COMPONENT
    // =====================================

    const renderGrowthChart = (
        title,
        subtitle,
        data,
        color,
        gradientId,
        dataKey = "count",
        currency = false
    ) => (
        <div className="report-chart-card">
            <div className="report-chart-header">
                <div>
                    <h3>{title}</h3>
                    <p>{subtitle}</p>
                </div>

                <TrendingUp size={21} />
            </div>

            {data.length > 0 ? (
                <ResponsiveContainer width="100%" height={280}>
                    <AreaChart
                        data={data}
                        margin={{
                            top: 10,
                            right: 15,
                            left: 5,
                            bottom: 5
                        }}
                    >
                        <defs>
                            <linearGradient
                                id={gradientId}
                                x1="0"
                                y1="0"
                                x2="0"
                                y2="1"
                            >
                                <stop
                                    offset="5%"
                                    stopColor={color}
                                    stopOpacity={0.35}
                                />
                                <stop
                                    offset="95%"
                                    stopColor={color}
                                    stopOpacity={0.02}
                                />
                            </linearGradient>
                        </defs>

                        <CartesianGrid
                            strokeDasharray="3 3"
                            vertical={false}
                        />

                        <XAxis
                            dataKey={
                                dataKey === "earned"
                                    ? "month"
                                    : "date"
                            }
                            tickFormatter={
                                currency
                                    ? undefined
                                    : (value) => formatDate(value)
                            }
                        />

                        <YAxis
                            allowDecimals={currency}
                            tickFormatter={
                                currency
                                    ? (value) =>
                                        Number(value).toLocaleString()
                                    : undefined
                            }
                        />

                        <Tooltip
                            labelFormatter={(value) =>
                                currency ? value : formatDate(value)
                            }
                            formatter={(value) =>
                                currency
                                    ? formatCurrency(value)
                                    : Number(value).toLocaleString()
                            }
                        />

                        <Area
                            type="monotone"
                            dataKey={dataKey}
                            name={title}
                            stroke={color}
                            strokeWidth={3}
                            fill={`url(#${gradientId})`}
                            activeDot={{ r: 6 }}
                        />
                    </AreaChart>
                </ResponsiveContainer>
            ) : (
                <EmptyChart
                    message={t(
                        "No data found for the selected filters.",
                        "තෝරාගත් පෙරහන් සඳහා දත්ත හමු නොවීය."
                    )}
                />
            )}
        </div>
    );

    // =====================================
    // TABLE EMPTY ROW
    // =====================================

    const EmptyTableRow = ({ message }) => (
        <tr>
            <td colSpan="3" className="report-no-data">
                {message}
            </td>
        </tr>
    );

    // =====================================
    // MAIN UI
    // =====================================

    return (
        <DashboardLayout
            role="admin"
            pageTitle={t("Reports & Analytics", "වාර්තා සහ විශ්ලේෂණ")}
        >
            <div className="admin-reports-page">

                {/* HEADER */}

                <div className="reports-header">
                    <div className="reports-title-row">
                        <div className="reports-title-icon">
                            <FileBarChart size={25} />
                        </div>

                        <div>
                            <h2>
                                {t(
                                    "Reports & Analytics",
                                    "වාර්තා සහ විශ්ලේෂණ"
                                )}
                            </h2>

                            <p>
                                {t(
                                    "Monitor platform performance and business growth.",
                                    "වේදිකාවේ කාර්යසාධනය සහ ව්‍යාපාර වර්ධනය නිරීක්ෂණය කරන්න."
                                )}
                            </p>
                        </div>
                    </div>

                    <div className="reports-header-actions">
                        <button
                            type="button"
                            className="report-download-btn"
                            onClick={downloadCSV}
                            disabled={!report || loading}
                        >
                            <Download size={17} />
                            {t("Export CSV", "CSV ලබාගන්න")}
                        </button>

                        <button
                            type="button"
                            className="report-refresh-btn"
                            onClick={() => fetchReports(filters)}
                            disabled={loading}
                        >
                            <RefreshCw
                                size={17}
                                className={loading ? "report-spin" : ""}
                            />
                            {t("Refresh", "නැවුම් කරන්න")}
                        </button>
                    </div>
                </div>

                {/* FILTERS */}

                <form
                    className="reports-filter-card"
                    onSubmit={handleGenerate}
                >
                    <div className="reports-filter-heading">
                        <div>
                            <Search size={19} />
                            <h3>
                                {t("Report Filters", "වාර්තා පෙරහන්")}
                            </h3>
                        </div>

                        <span>
                            {t(
                                "Asia/Colombo timezone",
                                "ශ්‍රී ලංකා වේලා කලාපය"
                            )}
                        </span>
                    </div>

                    <div className="reports-filter-grid">

                        <div className="report-filter-field">
                            <label>
                                {t("From Date", "ආරම්භක දිනය")}
                            </label>

                            <input
                                type="date"
                                value={filters.from}
                                max={filters.to || undefined}
                                onChange={(e) =>
                                    updateFilter("from", e.target.value)
                                }
                            />
                        </div>

                        <div className="report-filter-field">
                            <label>
                                {t("To Date", "අවසන් දිනය")}
                            </label>

                            <input
                                type="date"
                                value={filters.to}
                                min={filters.from || undefined}
                                onChange={(e) =>
                                    updateFilter("to", e.target.value)
                                }
                            />
                        </div>

                        <div className="report-filter-field">
                            <label>
                                {t("Report Type", "වාර්තා වර්ගය")}
                            </label>

                            <select
                                value={filters.reportType}
                                onChange={(e) =>
                                    updateFilter("reportType", e.target.value)
                                }
                            >
                                <option value="all">
                                    {t("All Reports", "සියලු වාර්තා")}
                                </option>
                                <option value="customers">
                                    {t("Customers", "පාරිභෝගිකයන්")}
                                </option>
                                <option value="providers">
                                    {t("Providers", "සේවා සපයන්නන්")}
                                </option>
                                <option value="bookings">
                                    {t("Bookings", "වෙන් කිරීම්")}
                                </option>
                                <option value="commissions">
                                    {t("Commissions", "කොමිස්")}
                                </option>
                            </select>
                        </div>

                        <div className="report-filter-field">
                            <label>
                                {t(
                                    "Provider Status",
                                    "සේවා සපයන්නාගේ තත්ත්වය"
                                )}
                            </label>

                            <select
                                value={filters.providerStatus}
                                onChange={(e) =>
                                    updateFilter(
                                        "providerStatus",
                                        e.target.value
                                    )
                                }
                            >
                                <option value="">
                                    {t("All Statuses", "සියලු තත්ත්වයන්")}
                                </option>
                                <option value="approved">Approved</option>
                                <option value="pending">Pending</option>
                                <option value="rejected">Rejected</option>
                            </select>
                        </div>

                        <div className="report-filter-field">
                            <label>
                                {t("Booking Status", "වෙන් කිරීමේ තත්ත්වය")}
                            </label>

                            <select
                                value={filters.bookingStatus}
                                onChange={(e) =>
                                    updateFilter(
                                        "bookingStatus",
                                        e.target.value
                                    )
                                }
                            >
                                <option value="">
                                    {t("All Statuses", "සියලු තත්ත්වයන්")}
                                </option>
                                <option value="pending">Pending</option>
                                <option value="accepted">Accepted</option>
                                <option value="in_progress">In Progress</option>
                                <option value="completed">Completed</option>
                                <option value="cancelled">Cancelled</option>
                                <option value="rejected">Rejected</option>
                            </select>
                        </div>

                        <div className="report-filter-field">
                            <label>
                                {t("Search", "සොයන්න")}
                            </label>

                            <input
                                type="text"
                                placeholder={t(
                                    "Name or phone...",
                                    "නම හෝ දුරකථන අංකය..."
                                )}
                                value={filters.search}
                                onChange={(e) =>
                                    updateFilter("search", e.target.value)
                                }
                            />
                        </div>
                    </div>

                    <div className="reports-filter-actions">
                        <button
                            type="button"
                            className="report-reset-btn"
                            onClick={handleReset}
                            disabled={loading}
                        >
                            {t("Reset Filters", "පෙරහන් ඉවත් කරන්න")}
                        </button>

                        <button
                            type="submit"
                            className="report-generate-btn"
                            disabled={loading}
                        >
                            {loading ? (
                                <RefreshCw
                                    size={18}
                                    className="report-spin"
                                />
                            ) : (
                                <BarChart3 size={18} />
                            )}

                            {loading
                                ? t(
                                    "Generating Report...",
                                    "වාර්තාව සකස් කරමින්..."
                                )
                                : t(
                                    "Generate Report",
                                    "වාර්තාව සකස් කරන්න"
                                )}
                        </button>
                    </div>
                </form>

                {/* FEEDBACK */}

                {error && (
                    <div className="reports-error">
                        <AlertCircle size={19} />
                        {error}
                    </div>
                )}

                {success && !loading && (
                    <div className="reports-success">
                        <CheckCircle size={19} />
                        {success}
                    </div>
                )}

                {loading && (
                    <div className="reports-loading">
                        <RefreshCw
                            className="report-spin"
                            size={28}
                        />

                        <p>
                            {t(
                                "Generating your report...",
                                "ඔබගේ වාර්තාව සකස් කරමින්..."
                            )}
                        </p>
                    </div>
                )}

                {/* REPORT CONTENT */}

                {report && (
                    <>
                        <div className="reports-generated-info">
                            <span>
                                <Clock size={15} />
                                {t("Last generated:", "අවසන් වරට සකස් කළේ:")}{" "}
                                {generatedAt?.toLocaleString() || "-"}
                            </span>
                        </div>

                        {/* SUMMARY CARDS */}

                        <div className="report-stats-grid">
                            <StatCard
                                title={t(
                                    "Total Customers",
                                    "මුළු පාරිභෝගිකයන්"
                                )}
                                value={customer.total}
                                icon={Users}
                                color="purple"
                                subtitle={`${customer.active || 0} ${t(
                                    "Active",
                                    "සක්‍රීය"
                                )}`}
                            />

                            <StatCard
                                title={t(
                                    "Total Providers",
                                    "මුළු සේවා සපයන්නන්"
                                )}
                                value={provider.total}
                                icon={UserCheck}
                                color="green"
                                subtitle={`${provider.approved || 0} ${t(
                                    "Approved",
                                    "අනුමත"
                                )}`}
                            />

                            <StatCard
                                title={t(
                                    "Total Bookings",
                                    "මුළු වෙන් කිරීම්"
                                )}
                                value={booking.total}
                                icon={CalendarCheck}
                                color="gold"
                                subtitle={`${booking.completed || 0} ${t(
                                    "Completed",
                                    "සම්පූර්ණයි"
                                )}`}
                            />

                            <StatCard
                                title={t(
                                    "Commission Earned",
                                    "උපයාගත් කොමිස්"
                                )}
                                value={formatCurrency(commission.earned)}
                                icon={Wallet}
                                color="blue"
                                subtitle={t(
                                    "Total earned",
                                    "මුළු උපයාගත් මුදල"
                                )}
                            />
                        </div>

                        {/* GROWTH GRAPHS */}

                        <div className="reports-section-heading">
                            <div>
                                <h3>
                                    {t(
                                        "Growth Analytics",
                                        "වර්ධන විශ්ලේෂණය"
                                    )}
                                </h3>

                                <p>
                                    {t(
                                        "Registration and activity trends",
                                        "ලියාපදිංචිවීම් සහ ක්‍රියාකාරකම්"
                                    )}
                                </p>
                            </div>

                            <TrendingUp size={23} />
                        </div>

                        <div className="reports-chart-grid">
                            {renderGrowthChart(
                                t("Customer Growth", "පාරිභෝගික වර්ධනය"),
                                t(
                                    "New customer registrations",
                                    "නව පාරිභෝගික ලියාපදිංචිවීම්"
                                ),
                                customerGrowth,
                                "#010038",
                                "customerGradient"
                            )}

                            {renderGrowthChart(
                                t(
                                    "Provider Growth",
                                    "සේවා සපයන්නන්ගේ වර්ධනය"
                                ),
                                t(
                                    "New provider registrations",
                                    "නව සේවා සපයන්නන්ගේ ලියාපදිංචිවීම්"
                                ),
                                providerGrowth,
                                "#65A30D",
                                "providerGradient"
                            )}

                            {renderGrowthChart(
                                t("Booking Growth", "වෙන් කිරීම් වර්ධනය"),
                                t(
                                    "Booking activity over time",
                                    "කාලය අනුව වෙන් කිරීම්"
                                ),
                                bookingGrowth,
                                "#EAB308",
                                "bookingGradient"
                            )}

                            {renderGrowthChart(
                                t("Commission Growth", "කොමිස් වර්ධනය"),
                                t(
                                    "Commission earned by month",
                                    "මාසිකව උපයාගත් කොමිස්"
                                ),
                                commissionGrowth,
                                "#010038",
                                "commissionGradient",
                                "earned",
                                true
                            )}
                        </div>

                        {/* BUSINESS PERFORMANCE */}

                        <div className="reports-section-heading">
                            <div>
                                <h3>
                                    {t(
                                        "Business Performance",
                                        "ව්‍යාපාර කාර්යසාධනය"
                                    )}
                                </h3>

                                <p>
                                    {t(
                                        "Platform activity and financial overview",
                                        "වේදිකාවේ ක්‍රියාකාරකම් සහ මූල්‍ය තොරතුරු"
                                    )}
                                </p>
                            </div>
                        </div>

                        <div className="reports-bottom-grid">

                            {/* BOOKING STATUS */}

                            <div className="report-chart-card">
                                <div className="report-chart-header">
                                    <div>
                                        <h3>
                                            {t(
                                                "Booking Status Overview",
                                                "වෙන් කිරීම් තත්ත්වය"
                                            )}
                                        </h3>

                                        <p>
                                            {t(
                                                "Bookings by status",
                                                "තත්ත්වය අනුව වෙන් කිරීම්"
                                            )}
                                        </p>
                                    </div>
                                </div>

                                {bookingStatusData.length > 0 ? (
                                    <ResponsiveContainer
                                        width="100%"
                                        height={270}
                                    >
                                        <PieChart>
                                            <Pie
                                                data={bookingStatusData}
                                                dataKey="value"
                                                nameKey="name"
                                                cx="50%"
                                                cy="50%"
                                                outerRadius={90}
                                                innerRadius={48}
                                                paddingAngle={3}
                                                label
                                            >
                                                {bookingStatusData.map(
                                                    (entry, index) => (
                                                        <Cell
                                                            key={entry.name}
                                                            fill={
                                                                COLORS[
                                                                    index %
                                                                    COLORS.length
                                                                ]
                                                            }
                                                        />
                                                    )
                                                )}
                                            </Pie>

                                            <Tooltip />
                                            <Legend />
                                        </PieChart>
                                    </ResponsiveContainer>
                                ) : (
                                    <EmptyChart />
                                )}
                            </div>

                            {/* COMMISSION SUMMARY */}

                            <div className="report-finance-card">
                                <div className="report-chart-header">
                                    <div>
                                        <h3>
                                            {t(
                                                "Commission Summary",
                                                "කොමිස් සාරාංශය"
                                            )}
                                        </h3>

                                        <p>
                                            {t(
                                                "Platform commission overview",
                                                "වේදිකාවේ කොමිස් තොරතුරු"
                                            )}
                                        </p>
                                    </div>

                                    <Wallet size={22} />
                                </div>

                                <div className="commission-summary-row">
                                    <span>
                                        <TrendingUp size={17} />
                                        {t("Total Earned", "මුළු උපයාගත්")}
                                    </span>

                                    <strong>
                                        {formatCurrency(commission.earned)}
                                    </strong>
                                </div>

                                <div className="commission-summary-row">
                                    <span>
                                        <CheckCircle size={17} />
                                        {t("Collected", "ලැබුණු මුදල")}
                                    </span>

                                    <strong className="commission-green">
                                        {formatCurrency(commission.collected)}
                                    </strong>
                                </div>

                                <div className="commission-summary-row">
                                    <span>
                                        <AlertCircle size={17} />
                                        {t("Outstanding", "ගෙවීමට ඇති")}
                                    </span>

                                    <strong className="commission-orange">
                                        {formatCurrency(commission.outstanding)}
                                    </strong>
                                </div>

                                <div className="commission-summary-row">
                                    <span>
                                        <XCircle size={17} />
                                        {t("Overdue", "කල් ඉකුත් වූ")}
                                    </span>

                                    <strong className="commission-red">
                                        {formatCurrency(commission.overdue)}
                                    </strong>
                                </div>
                            </div>
                        </div>

                        {/* PROVIDER AND CUSTOMER PERFORMANCE */}

                        <div className="reports-table-grid">

                            {/* TOP PROVIDERS */}

                            <div className="report-table-card">
                                <div className="report-table-header">
                                    <div>
                                        <h3>
                                            {t(
                                                "Top Provider Performance",
                                                "ඉහළම සේවා සපයන්නන්"
                                            )}
                                        </h3>

                                        <p>
                                            {t(
                                                "Providers with highest booking activity",
                                                "වැඩිම වෙන් කිරීම් ඇති සේවා සපයන්නන්"
                                            )}
                                        </p>
                                    </div>
                                </div>

                                <div className="report-table-wrapper">
                                    <table>
                                        <thead>
                                            <tr>
                                                <th>
                                                    {t("Provider", "සේවා සපයන්නා")}
                                                </th>
                                                <th>
                                                    {t("Bookings", "වෙන් කිරීම්")}
                                                </th>
                                                <th>
                                                    {t("Completed", "සම්පූර්ණයි")}
                                                </th>
                                            </tr>
                                        </thead>

                                        <tbody>
                                            {(report.providerPerformance || [])
                                                .length > 0 ? (
                                                report.providerPerformance.map(
                                                    (item, index) => (
                                                        <tr key={item._id || index}>
                                                            <td>
                                                                <strong>
                                                                    {item.providerName ||
                                                                        item.name ||
                                                                        "-"}
                                                                </strong>
                                                            </td>

                                                            <td>
                                                                {item.totalBookings || 0}
                                                            </td>

                                                            <td>
                                                                <span className="report-completed-badge">
                                                                    {item.completedBookings || 0}
                                                                </span>
                                                            </td>
                                                        </tr>
                                                    )
                                                )
                                            ) : (
                                                <EmptyTableRow
                                                    message={t(
                                                        "No provider data available",
                                                        "දත්ත නොමැත"
                                                    )}
                                                />
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            {/* TOP CUSTOMERS */}

                            <div className="report-table-card">
                                <div className="report-table-header">
                                    <div>
                                        <h3>
                                            {t(
                                                "Top Customer Activity",
                                                "ඉහළම පාරිභෝගික ක්‍රියාකාරකම්"
                                            )}
                                        </h3>

                                        <p>
                                            {t(
                                                "Customers with highest booking activity",
                                                "වැඩිම වෙන් කිරීම් සිදු කළ පාරිභෝගිකයන්"
                                            )}
                                        </p>
                                    </div>
                                </div>

                                <div className="report-table-wrapper">
                                    <table>
                                        <thead>
                                            <tr>
                                                <th>
                                                    {t("Customer", "පාරිභෝගිකයා")}
                                                </th>
                                                <th>
                                                    {t("Phone", "දුරකථනය")}
                                                </th>
                                                <th>
                                                    {t("Bookings", "වෙන් කිරීම්")}
                                                </th>
                                            </tr>
                                        </thead>

                                        <tbody>
                                            {(report.customerActivity || [])
                                                .length > 0 ? (
                                                report.customerActivity.map(
                                                    (item, index) => (
                                                        <tr key={item._id || index}>
                                                            <td>
                                                                <strong>
                                                                    {item.customerName ||
                                                                        item.name ||
                                                                        "-"}
                                                                </strong>
                                                            </td>

                                                            <td>
                                                                {item.customerPhone ||
                                                                    item.phone ||
                                                                    "-"}
                                                            </td>

                                                            <td>
                                                                {item.totalBookings || 0}
                                                            </td>
                                                        </tr>
                                                    )
                                                )
                                            ) : (
                                                <EmptyTableRow
                                                    message={t(
                                                        "No customer data available",
                                                        "දත්ත නොමැත"
                                                    )}
                                                />
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>

                        {/* RECENT REGISTRATIONS */}

                        <div className="reports-table-grid">

                            {/* RECENT CUSTOMERS */}

                            <div className="report-table-card">
                                <div className="report-table-header">
                                    <h3>
                                        {t(
                                            "Recent Customers",
                                            "මෑතකදී ලියාපදිංචි වූ පාරිභෝගිකයන්"
                                        )}
                                    </h3>
                                </div>

                                <div className="report-table-wrapper">
                                    <table>
                                        <thead>
                                            <tr>
                                                <th>{t("Name", "නම")}</th>
                                                <th>{t("Phone", "දුරකථනය")}</th>
                                                <th>
                                                    {t("Registered", "ලියාපදිංචි දිනය")}
                                                </th>
                                            </tr>
                                        </thead>

                                        <tbody>
                                            {(report.recentCustomers || [])
                                                .length > 0 ? (
                                                report.recentCustomers.map(
                                                    (item, index) => (
                                                        <tr key={item._id || index}>
                                                            <td>
                                                                <strong>
                                                                    {item.name || "-"}
                                                                </strong>
                                                            </td>

                                                            <td>
                                                                {item.phone || "-"}
                                                            </td>

                                                            <td>
                                                                {formatDate(item.createdAt)}
                                                            </td>
                                                        </tr>
                                                    )
                                                )
                                            ) : (
                                                <EmptyTableRow
                                                    message={t(
                                                        "No recent customers",
                                                        "පාරිභෝගිකයන් නොමැත"
                                                    )}
                                                />
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            {/* RECENT PROVIDERS */}

                            <div className="report-table-card">
                                <div className="report-table-header">
                                    <h3>
                                        {t(
                                            "Recent Providers",
                                            "මෑතකදී ලියාපදිංචි වූ සේවා සපයන්නන්"
                                        )}
                                    </h3>
                                </div>

                                <div className="report-table-wrapper">
                                    <table>
                                        <thead>
                                            <tr>
                                                <th>{t("Business", "ව්‍යාපාරය")}</th>
                                                <th>{t("Status", "තත්ත්වය")}</th>
                                                <th>
                                                    {t("Registered", "ලියාපදිංචි දිනය")}
                                                </th>
                                            </tr>
                                        </thead>

                                        <tbody>
                                            {(report.recentProviders || [])
                                                .length > 0 ? (
                                                report.recentProviders.map(
                                                    (item, index) => (
                                                        <tr key={item._id || index}>
                                                            <td>
                                                                <strong>
                                                                    {item.businessName ||
                                                                        item.name ||
                                                                        "-"}
                                                                </strong>
                                                            </td>

                                                            <td>
                                                                <span
                                                                    className={`report-status-badge ${
                                                                        item.verificationStatus ||
                                                                        "pending"
                                                                    }`}
                                                                >
                                                                    {item.verificationStatus ||
                                                                        "pending"}
                                                                </span>
                                                            </td>

                                                            <td>
                                                                {formatDate(item.createdAt)}
                                                            </td>
                                                        </tr>
                                                    )
                                                )
                                            ) : (
                                                <EmptyTableRow
                                                    message={t(
                                                        "No recent providers",
                                                        "සේවා සපයන්නන් නොමැත"
                                                    )}
                                                />
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    </>
                )}
            </div>
        </DashboardLayout>
    );
}

export default AdminReports;
