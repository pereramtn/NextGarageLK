
import { useCallback, useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import axios from "axios";

import {
    Users,
    UserCheck,
    Clock,
    UserX,
    RefreshCw,
    AlertCircle,
    Bell,
    FileCheck,
    MessageCircle,
    UsersRound
} from "lucide-react";

import DashboardLayout from "../../components/dashboard/DashboardLayout";
import "./AdminDashboard.css";

const API_URL =
    import.meta.env.VITE_API_URL || "http://localhost:5000/api";

function getList(data, key) {
    if (Array.isArray(data?.[key])) return data[key];
    if (Array.isArray(data?.data?.[key])) return data.data[key];
    if (Array.isArray(data?.data)) return data.data;
    return [];
}

function AdminDashboard() {
    const [providers, setProviders] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [pendingCount, setPendingCount] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const language =
        localStorage.getItem("nextgarage_language") || "en";

    const currentLanguage = language === "si" ? "si" : "en";

    const translations = {
        en: {
            title: "Admin Dashboard",
            welcome: "Welcome back, Admin",
            description: "Overview of your Next Garage LK platform.",
            totalProviders: "Total Providers",
            totalCustomers: "Total Customers",
            approved: "Approved Providers",
            pending: "Pending Approvals",
            rejected: "Rejected Providers",
            quickAccess: "Quick Access",
            notifications: "Notifications",
            verifications: "Verifications",
            chats: "Chats",
            recentProviders: "Recent Providers",
            recentCustomers: "Recent Customers",
            name: "Provider",
            customer: "Customer",
            business: "Business",
            phone: "Phone",
            email: "Email",
            status: "Status",
            date: "Registered Date",
            noProviders: "No providers found.",
            noCustomers: "No customers found.",
            loading: "Loading dashboard...",
            error: "Unable to load dashboard data.",
            retry: "Try Again",
            approvedStatus: "Approved",
            pendingStatus: "Pending",
            rejectedStatus: "Rejected"
        },
        si: {
            title: "පරිපාලක පුවරුව",
            welcome: "ආයුබෝවන්, පරිපාලක",
            description: "Next Garage LK වේදිකාවේ සමස්ත තොරතුරු.",
            totalProviders: "මුළු සේවා සපයන්නන්",
            totalCustomers: "මුළු පාරිභෝගිකයින්",
            approved: "අනුමත සේවා සපයන්නන්",
            pending: "අනුමැතිය බලාපොරොත්තුවෙන්",
            rejected: "ප්‍රතික්ෂේප කළ සේවා සපයන්නන්",
            quickAccess: "ඉක්මන් ප්‍රවේශය",
            notifications: "දැනුම්දීම්",
            verifications: "සත්‍යාපනය",
            chats: "පණිවිඩ",
            recentProviders: "මෑතකදී ලියාපදිංචි වූ සේවා සපයන්නන්",
            recentCustomers: "මෑතකදී ලියාපදිංචි වූ පාරිභෝගිකයින්",
            name: "සේවා සපයන්නා",
            customer: "පාරිභෝගිකයා",
            business: "ව්‍යාපාරය",
            phone: "දුරකථනය",
            email: "විද්‍යුත් තැපෑල",
            status: "තත්ත්වය",
            date: "ලියාපදිංචි දිනය",
            noProviders: "සේවා සපයන්නන් නොමැත.",
            noCustomers: "පාරිභෝගිකයින් නොමැත.",
            loading: "තොරතුරු ලබාගනිමින්...",
            error: "තොරතුරු ලබාගැනීමට නොහැක.",
            retry: "නැවත උත්සාහ කරන්න",
            approvedStatus: "අනුමතයි",
            pendingStatus: "බලාපොරොත්තුවෙන්",
            rejectedStatus: "ප්‍රතික්ෂේපයි"
        }
    };

    const t = translations[currentLanguage];

    /* =====================================
       FETCH DASHBOARD DATA
    ===================================== */

    const fetchDashboardData = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const token =
                localStorage.getItem("nextgarage_token") ||
                sessionStorage.getItem("nextgarage_token");

            if (!token) {
                throw new Error("Authentication token not found");
            }

            const config = {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            };

            const [
                providersResponse,
                pendingResponse,
                customersResponse
            ] = await Promise.all([
                axios.get(`${API_URL}/admin/providers`, config),
                axios.get(`${API_URL}/admin/providers/pending`, config),
                axios.get(`${API_URL}/admin/customers`, config)
            ]);

            if (
                !providersResponse.data?.success ||
                !pendingResponse.data?.success ||
                !customersResponse.data?.success
            ) {
                throw new Error("Dashboard data unavailable");
            }

            const providerList = getList(
                providersResponse.data,
                "providers"
            );

            const customerList = getList(
                customersResponse.data,
                "customers"
            );

            setProviders(providerList);
            setCustomers(customerList);

            setPendingCount(
                Number(pendingResponse.data.count) || 0
            );

        } catch (err) {
            console.error(
                "Admin dashboard error:",
                err.response?.data || err
            );

            if (
                err.response?.status === 401 ||
                err.response?.status === 403
            ) {
                setError(
                    currentLanguage === "si"
                        ? "ප්‍රවේශ වීමට අවසර නැත. නැවත Login වන්න."
                        : "Access denied. Please login again."
                );
            } else {
                setError(
                    err.response?.data?.message || t.error
                );
            }
        } finally {
            setLoading(false);
        }
    }, [currentLanguage, t.error]);

    useEffect(() => {
        fetchDashboardData();
    }, [fetchDashboardData]);

    /* =====================================
       STATISTICS
    ===================================== */

    const totalProviders = providers.length;
    const totalCustomers = customers.length;

    const approvedCount = providers.filter(
        (provider) =>
            provider.verificationStatus === "approved"
    ).length;

    const rejectedCount = providers.filter(
        (provider) =>
            provider.verificationStatus === "rejected"
    ).length;

    const sortByNewest = (items) =>
        [...items].sort(
            (a, b) =>
                new Date(b.createdAt || 0) -
                new Date(a.createdAt || 0)
        );

    const recentProviders = sortByNewest(providers).slice(0, 5);
    const recentCustomers = sortByNewest(customers).slice(0, 5);

    const cards = [
        {
            title: t.totalProviders,
            value: totalProviders,
            icon: Users,
            color: "navy"
        },
        {
            title: t.totalCustomers,
            value: totalCustomers,
            icon: UsersRound,
            color: "purple"
        },
        {
            title: t.approved,
            value: approvedCount,
            icon: UserCheck,
            color: "green"
        },
        {
            title: t.pending,
            value: pendingCount,
            icon: Clock,
            color: "gold"
        },
        {
            title: t.rejected,
            value: rejectedCount,
            icon: UserX,
            color: "red"
        }
    ];

    /* =====================================
       STATUS
    ===================================== */

    const getStatus = (status) => {
        if (status === "approved") {
            return {
                label: t.approvedStatus,
                className: "approved"
            };
        }

        if (status === "rejected") {
            return {
                label: t.rejectedStatus,
                className: "rejected"
            };
        }

        return {
            label: t.pendingStatus,
            className: "pending"
        };
    };

    /* =====================================
       DATE FORMAT
    ===================================== */

    const formatDate = (date) => {
        if (!date) return "-";

        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) return "-";

        return parsedDate.toLocaleDateString(
            currentLanguage === "si" ? "si-LK" : "en-GB"
        );
    };

    /* =====================================
       QUICK ACCESS
    ===================================== */

    const quickLinks = [
        {
            title: t.notifications,
            path: "/admin/notifications",
            icon: Bell,
            color: "quick-notifications"
        },
        {
            title: t.verifications,
            path: "/admin/verifications",
            icon: FileCheck,
            color: "quick-verifications"
        },
        {
            title: t.chats,
            path: "/admin/chat",
            icon: MessageCircle,
            color: "quick-chats"
        }
    ];

    /* =====================================
       TABLE COMPONENT
    ===================================== */

    const renderProviderTable = () => (
        <div className="admin-table-wrapper">
            <table className="admin-providers-table">
                <thead>
                    <tr>
                        <th>{t.name}</th>
                        <th>{t.business}</th>
                        <th>{t.phone}</th>
                        <th>{t.status}</th>
                        <th>{t.date}</th>
                    </tr>
                </thead>

                <tbody>
                    {recentProviders.length > 0 ? (
                        recentProviders.map((provider) => {
                            const status = getStatus(
                                provider.verificationStatus
                            );

                            return (
                                <tr key={provider._id}>
                                    <td>
                                        <strong>
                                            {provider.name || "-"}
                                        </strong>
                                    </td>

                                    <td>
                                        {provider.businessName || "-"}
                                    </td>

                                    <td>{provider.phone || "-"}</td>

                                    <td>
                                        <span
                                            className={`admin-status-badge ${status.className}`}
                                        >
                                            {status.label}
                                        </span>
                                    </td>

                                    <td>
                                        {formatDate(provider.createdAt)}
                                    </td>
                                </tr>
                            );
                        })
                    ) : (
                        <tr>
                            <td colSpan="5">
                                <div className="admin-empty-state">
                                    {t.noProviders}
                                </div>
                            </td>
                        </tr>
                    )}
                </tbody>
            </table>
        </div>
    );

    const renderCustomerTable = () => (
        <div className="admin-table-wrapper">
            <table className="admin-providers-table admin-customers-table">
                <thead>
                    <tr>
                        <th>{t.customer}</th>
                        <th>{t.phone}</th>
                        <th>{t.email}</th>
                        <th>{t.date}</th>
                    </tr>
                </thead>

                <tbody>
                    {recentCustomers.length > 0 ? (
                        recentCustomers.map((customer) => (
                            <tr key={customer._id || customer.phone}>
                                <td>
                                    <strong>
                                        {customer.name ||
                                            customer.fullName ||
                                            "-"}
                                    </strong>
                                </td>

                                <td>{customer.phone || "-"}</td>

                                <td>{customer.email || "-"}</td>

                                <td>{formatDate(customer.createdAt)}</td>
                            </tr>
                        ))
                    ) : (
                        <tr>
                            <td colSpan="4">
                                <div className="admin-empty-state">
                                    {t.noCustomers}
                                </div>
                            </td>
                        </tr>
                    )}
                </tbody>
            </table>
        </div>
    );

    /* =====================================
       DASHBOARD UI
    ===================================== */

    return (
        <DashboardLayout
            role="admin"
            pageTitle={t.title}
        >
            <div className="admin-dashboard">

                {/* Heading */}

                <div className="admin-dashboard-heading">
                    <div>
                        <h1>{t.welcome}</h1>
                        <p>{t.description}</p>
                    </div>

                    <button
                        type="button"
                        className="admin-refresh-button"
                        onClick={fetchDashboardData}
                        disabled={loading}
                        title={t.retry}
                    >
                        <RefreshCw
                            size={17}
                            className={loading ? "refresh-spinning" : ""}
                        />
                    </button>
                </div>

                {loading ? (
                    <div className="admin-dashboard-loading">
                        <div className="admin-loading-spinner"></div>
                        <p>{t.loading}</p>
                    </div>
                ) : error ? (
                    <div className="admin-dashboard-error">
                        <AlertCircle size={22} />
                        <p>{error}</p>

                        <button
                            type="button"
                            onClick={fetchDashboardData}
                        >
                            {t.retry}
                        </button>
                    </div>
                ) : (
                    <>
                        {/* Statistics */}

                        <div className="admin-statistics-grid">
                            {cards.map((card) => {
                                const Icon = card.icon;

                                return (
                                    <div
                                        className="admin-stat-card"
                                        key={card.title}
                                    >
                                        <div className="admin-stat-info">
                                            <p>{card.title}</p>
                                            <h2>{card.value}</h2>
                                        </div>

                                        <div
                                            className={`admin-stat-icon ${card.color}`}
                                        >
                                            <Icon size={24} />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Quick Access */}

                        <section className="admin-quick-section">
                            <div className="admin-section-heading">
                                <h2>{t.quickAccess}</h2>
                            </div>

                            <div className="admin-quick-grid">
                                {quickLinks.map((item) => {
                                    const Icon = item.icon;

                                    return (
                                        <NavLink
                                            to={item.path}
                                            key={item.path}
                                            className={`admin-quick-card ${item.color}`}
                                        >
                                            <div className="admin-quick-icon">
                                                <Icon size={24} />
                                            </div>

                                            <span>{item.title}</span>

                                            <span className="admin-quick-arrow">
                                                →
                                            </span>
                                        </NavLink>
                                    );
                                })}
                            </div>
                        </section>

                        {/* Recent Providers */}

                        <section className="admin-recent-section">
                            <div className="admin-section-heading">
                                <h2>{t.recentProviders}</h2>
                            </div>

                            {renderProviderTable()}
                        </section>

                        {/* Recent Customers */}

                        <section className="admin-recent-section admin-recent-customers">
                            <div className="admin-section-heading">
                                <h2>{t.recentCustomers}</h2>
                            </div>

                            {renderCustomerTable()}
                        </section>
                    </>
                )}
            </div>
        </DashboardLayout>
    );
}

export default AdminDashboard;
