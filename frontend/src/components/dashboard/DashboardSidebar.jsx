
import { useCallback, useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import { io } from "socket.io-client";
import axios from "axios";

import {
    LayoutDashboard,
    CalendarDays,
    ClipboardList,
    Users,
    Wrench,
    Settings,
    UserRound,
    ShieldCheck,
    FileCheck,
    Star,
    Wallet,
    CreditCard,
    Bell,
    MapPin,
    MessageCircle,
    BarChart3,
    X,
    PanelLeftClose,
    PanelLeftOpen
} from "lucide-react";

import logo from "../../assets/logo3.webp";
import "./DashboardSidebar.css";

const API_URL =
    import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const SOCKET_URL = API_URL.replace(/\/api\/?$/, "");

// =========================================
// SIDEBAR MENU ITEMS
// =========================================

const menuItems = {
    admin: [
        {
            label: "Dashboard",
            si: "පාලක පුවරුව",
            path: "/admin-dashboard",
            icon: LayoutDashboard
        },
        {
            label: "Providers",
            si: "සේවා සපයන්නන්",
            path: "/admin/providers",
            icon: Wrench
        },
        {
            label: "Customers",
            si: "පාරිභෝගිකයින්",
            path: "/admin/customers",
            icon: Users
        },
        {
            label: "Bookings",
            si: "වෙන් කිරීම්",
            path: "/admin/bookings",
            icon: CalendarDays
        },
        {
            label: "Verifications",
            si: "සත්‍යාපනය",
            path: "/admin/verifications",
            icon: FileCheck
        },
        {
            label: "Payments & Commission",
            si: "ගෙවීම් සහ කොමිස්",
            path: "/admin/payments",
            icon: Wallet
        },
        {
            label: "Reports",
            si: "වාර්තා",
            path: "/admin/reports",
            icon: BarChart3
        },
        {
            label: "Chat",
            si: "පණිවිඩ",
            path: "/admin/chat",
            icon: MessageCircle,
            isChat: true
        },
        {
            label: "Notifications",
            si: "දැනුම්දීම්",
            path: "/admin/notifications",
            icon: Bell
        },
        {
            label: "My Profile",
            si: "මගේ ගිණුම",
            path: "/admin/profile",
            icon: UserRound
        },
        {
            label: "Settings",
            si: "සැකසුම්",
            path: "/admin/settings",
            icon: Settings
        }
    ],

    provider: [
        {
            label: "Dashboard",
            si: "පාලක පුවරුව",
            path: "/provider-dashboard",
            icon: LayoutDashboard
        },
        {
            label: "My Bookings",
            si: "මගේ වෙන් කිරීම්",
            path: "/provider/bookings",
            icon: ClipboardList
        },
        {
            label: "My Services",
            si: "මගේ සේවාවන්",
            path: "/provider/services",
            icon: Wrench
        },
        {
            label: "Commission Payments",
            si: "කොමිස් ගෙවීම්",
            path: "/provider/commissions",
            icon: Wallet
        },
        {
            label: "Reviews",
            si: "සමාලෝචන",
            path: "/provider/reviews",
            icon: Star
        },

        {
            label: "Chat with Admin",
            si: "පරිපාලක සමඟ පණිවිඩ",
            path: "/provider/chat",
            icon: MessageCircle,
            isChat: true
        },
        {
            label: "Notifications",
            si: "දැනුම්දීම්",
            path: "/provider/notifications",
            icon: Bell
        },
        {
            label: "My Profile",
            si: "මගේ ගිණුම",
            path: "/provider/profile",
            icon: UserRound
        },
    ],

    customer: [
        {
            label: "Dashboard",
            si: "පාලක පුවරුව",
            path: "/customer-dashboard",
            icon: LayoutDashboard
        },
        {
            label: "Request Provider",
            si: "සේවා සපයන්නෙකු ඉල්ලන්න",
            path: "/customer/request-provider",
            icon: MapPin
        },
        {
            label: "My Bookings",
            si: "මගේ වෙන් කිරීම්",
            path: "/customer/bookings",
            icon: CalendarDays
        },
        {
            label: "Payments",
            si: "ගෙවීම්",
            path: "/customer/payments",
            icon: CreditCard
        },
        {
            label: "Add Review",
            si: "සමාලෝචනයක් එක් කරන්න",
            path: "/customer/reviews",
            icon: Star
        },
        {
            label: "Chat with Admin",
            si: "පරිපාලක සමඟ පණිවිඩ",
            path: "/customer/chat",
            icon: MessageCircle,
            isChat: true
        },
        {
            label: "Notifications",
            si: "දැනුම්දීම්",
            path: "/customer/notifications",
            icon: Bell
        },
        {
            label: "My Profile",
            si: "මගේ ගිණුම",
            path: "/customer/profile",
            icon: UserRound
        },
    ]
};

// =========================================
// SIDEBAR TITLES
// =========================================

const titles = {
    en: {
        admin: "Admin Panel",
        provider: "Provider Panel",
        customer: "Customer Panel",
        menu: "MAIN MENU",
        trusted: "Trusted Service Platform",
        expand: "Expand sidebar",
        collapse: "Collapse sidebar",
        close: "Close sidebar",
        unread: "unread messages"
    },

    si: {
        admin: "පරිපාලක පුවරුව",
        provider: "සේවා සපයන්නාගේ පුවරුව",
        customer: "පාරිභෝගික පුවරුව",
        menu: "ප්‍රධාන මෙනුව",
        trusted: "විශ්වාසදායක සේවා වේදිකාව",
        expand: "මෙනුව පුළුල් කරන්න",
        collapse: "මෙනුව හකුළන්න",
        close: "මෙනුව වසන්න",
        unread: "නොකියවූ පණිවිඩ"
    }
};

// =========================================
// DASHBOARD SIDEBAR
// =========================================

function DashboardSidebar({
    role = "provider",
    isOpen = false,
    collapsed = false,
    onClose,
    onToggle
}) {
    const [unreadCount, setUnreadCount] = useState(0);

    const token =
        localStorage.getItem("nextgarage_token") ||
        sessionStorage.getItem("nextgarage_token");

    const language =
        localStorage.getItem("nextgarage_language") || "en";

    const currentLanguage = language === "si" ? "si" : "en";

    const items = menuItems[role] || menuItems.provider;
    const t = titles[currentLanguage];

    const panelTitle = t[role] || t.provider;

    // =====================================
    // FETCH CHAT UNREAD COUNT
    // =====================================

    const fetchUnreadCount = useCallback(async () => {
        if (!token) {
            setUnreadCount(0);
            return;
        }

        try {
            const response = await axios.get(
                `${API_URL}/chat/unread-count`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            if (response.data?.success) {
                const count =
                    response.data.unreadCount ??
                    response.data.count ??
                    response.data.totalUnread ??
                    0;

                setUnreadCount(Number(count) || 0);
            }
        } catch (error) {
            console.error(
                "Chat unread count error:",
                error.response?.data || error.message
            );
        }
    }, [token]);

    // =====================================
    // SOCKET.IO CONNECTION
    // =====================================

    useEffect(() => {
        if (!token) {
            setUnreadCount(0);
            return;
        }

        fetchUnreadCount();

        const socket = io(`${SOCKET_URL}/chat`, {
            auth: {
                token
            },
            transports: ["websocket", "polling"],
            reconnection: true
        });

        socket.on("chat:connected", fetchUnreadCount);
        socket.on("chat:new_message", fetchUnreadCount);
        socket.on("chat:unread_updated", fetchUnreadCount);
        socket.on("chat:messages_read", fetchUnreadCount);

        return () => {
            socket.removeAllListeners();
            socket.disconnect();
        };
    }, [token, fetchUnreadCount]);

    // =====================================
    // SIDEBAR UI
    // =====================================

    return (
        <>
            {/* Mobile Overlay */}

            {isOpen && (
                <div
                    className="dashboard-sidebar-overlay"
                    onClick={onClose}
                />
            )}

            {/* Sidebar */}

            <aside
                className={`dashboard-sidebar
                    ${isOpen ? "sidebar-open" : ""}
                    ${collapsed ? "sidebar-is-collapsed" : ""}
                `}
            >
                {/* Sidebar Header */}

                <div className="dashboard-sidebar-heading">
                    <img
                        src={logo}
                        alt="Next Garage LK"
                        className="dashboard-sidebar-logo"
                    />

                    <button
                        type="button"
                        className="dashboard-sidebar-collapse"
                        onClick={onToggle}
                        title={collapsed ? t.expand : t.collapse}
                        aria-label={collapsed ? t.expand : t.collapse}
                    >
                        {collapsed ? (
                            <PanelLeftOpen size={21} />
                        ) : (
                            <PanelLeftClose size={21} />
                        )}
                    </button>

                    <button
                        type="button"
                        className="dashboard-sidebar-close"
                        onClick={onClose}
                        aria-label={t.close}
                    >
                        <X size={21} />
                    </button>
                </div>

                {/* Panel Title */}

                <div className="dashboard-sidebar-panel-title">
                    <span>{panelTitle}</span>
                </div>

                {/* Navigation Menu */}

                <nav className="dashboard-sidebar-menu">
                    <span className="dashboard-sidebar-section">
                        {t.menu}
                    </span>

                    {items.map((item) => {
                        const Icon = item.icon;

                        const translatedLabel =
                            currentLanguage === "si"
                                ? item.si
                                : item.label;

                        return (
                            <NavLink
                                key={item.path}
                                to={item.path}
                                end={item.path.endsWith("dashboard")}
                                title={
                                    collapsed
                                        ? translatedLabel
                                        : ""
                                }
                                className={({ isActive }) =>
                                    `dashboard-sidebar-link ${isActive ? "active" : ""
                                    }`
                                }
                                onClick={onClose}
                            >
                                <Icon size={20} />

                                <span>{translatedLabel}</span>

                                {item.isChat && unreadCount > 0 && (
                                    <span
                                        className="sidebar-chat-unread-badge"
                                        title={`${unreadCount} ${t.unread}`}
                                    >
                                        {unreadCount > 99
                                            ? "99+"
                                            : unreadCount}
                                    </span>
                                )}
                            </NavLink>
                        );
                    })}
                </nav>

                {/* Sidebar Bottom */}

                <div className="dashboard-sidebar-bottom">
                    <ShieldCheck size={21} />

                    <div>
                        <strong>Next Garage LK</strong>
                        <span>{t.trusted}</span>
                    </div>
                </div>
            </aside>
        </>
    );
}

export default DashboardSidebar;
