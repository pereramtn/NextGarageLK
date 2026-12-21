
import { useEffect, useState } from "react";
import {
    BrowserRouter,
    Routes,
    Route,
    Navigate
} from "react-router-dom";
import axios from "axios";

// General Pages
import LanguageSelection from "./pages/LanguageSelection";
import Home from "./pages/Home";
import GuestHome from "./pages/GuestHome";
import Login from "./pages/Login";
import Register from "./pages/Register";

// Customer
import CustomerDashboard from "./pages/CustomerDashboard";

// Provider
import ProviderBusinessDetails from "./pages/ProviderBusinessDetails";
import ProviderVerificationPending from "./pages/ProviderVerificationPending";
import ProviderDashboard from "./pages/provider/ProviderDashboard";

// Admin
import AdminProviderVerifications from "./pages/admin/AdminProviderVerifications";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminProviders from "./pages/admin/AdminProviders";
import AdminCustomers from "./pages/admin/AdminCustomers";
import AdminBookings from "./pages/admin/AdminBookings";
import AdminPayments from "./pages/admin/AdminPayments";
import AdminSettings from "./pages/admin/AdminSettings";

const API_URL =
    import.meta.env.VITE_API_URL || "http://localhost:5000/api";


// ==========================================
// General Protected Route
// ==========================================

function ProtectedRoute({ children, allowedRoles = [] }) {
    const token =
        localStorage.getItem("nextgarage_token") ||
        sessionStorage.getItem("nextgarage_token");

    const role =
        localStorage.getItem("nextgarage_role") ||
        sessionStorage.getItem("nextgarage_role");

    if (!token) {
        return <Navigate to="/login" replace />;
    }

    if (allowedRoles.length > 0 && !allowedRoles.includes(role)) {
        if (role === "admin") {
            return <Navigate to="/admin-dashboard" replace />;
        }

        if (role === "provider") {
            return <Navigate to="/provider-dashboard" replace />;
        }

        if (role === "customer") {
            return <Navigate to="/customer-dashboard" replace />;
        }

        return <Navigate to="/login" replace />;
    }

    return children;
}


// ==========================================
// Provider Dashboard Access Protection
// ==========================================

function ProtectedProviderDashboard() {
    const [checking, setChecking] = useState(true);
    const [destination, setDestination] = useState(null);

    useEffect(() => {
        let isMounted = true;

        const checkProviderAccess = async () => {
            const token =
                localStorage.getItem("nextgarage_token") ||
                sessionStorage.getItem("nextgarage_token");

            const role =
                localStorage.getItem("nextgarage_role") ||
                sessionStorage.getItem("nextgarage_role");

            if (!token || role !== "provider") {
                if (isMounted) {
                    setDestination("/login?role=provider");
                    setChecking(false);
                }
                return;
            }

            try {
                const response = await axios.get(
                    `${API_URL}/provider/status`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`
                        }
                    }
                );

                const provider = response.data?.provider;

                if (!response.data?.success || !provider) {
                    throw new Error("Unable to verify provider status");
                }

                if (!isMounted) return;

                // Blocked or manually suspended accounts
                if (
                    provider.isBlocked === true ||
                    provider.adminAccessStatus === "suspended"
                ) {
                    setDestination("/provider-verification-pending");
                    setChecking(false);
                    return;
                }

                // Commission suspension
                if (provider.commissionSuspended === true) {
                    setDestination("/provider-verification-pending");
                    setChecking(false);
                    return;
                }

                // Business details not submitted
                if (provider.businessDetailsStatus !== "submitted") {
                    setDestination("/provider-business-details");
                    setChecking(false);
                    return;
                }

                // Rejected applications
                if (
                    provider.verificationStatus === "rejected" ||
                    provider.documentStatus === "rejected"
                ) {
                    setDestination("/provider-verification-pending");
                    setChecking(false);
                    return;
                }

                // Only fully approved providers can access dashboard
                const isApproved =
                    provider.verificationStatus === "approved" &&
                    provider.documentStatus === "approved" &&
                    provider.isVerified === true;

                if (isApproved) {
                    setDestination("allowed");
                } else {
                    setDestination("/provider-verification-pending");
                }

                setChecking(false);

            } catch (error) {
                if (!isMounted) return;

                if (
                    error.response?.status === 401 ||
                    error.response?.status === 403
                ) {
                    setDestination("/login?role=provider");
                } else {
                    setDestination("/provider-verification-pending");
                }

                setChecking(false);
            }
        };

        checkProviderAccess();

        return () => {
            isMounted = false;
        };
    }, []);

    if (checking) {
        return (
            <div
                style={{
                    minHeight: "100vh",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "14px",
                    background: "#FFFFFF",
                    color: "#010038"
                }}
            >
                <div
                    style={{
                        width: "42px",
                        height: "42px",
                        border: "4px solid #E2E8F0",
                        borderTop: "4px solid #A3E635",
                        borderRadius: "50%",
                        animation: "providerRouteSpin 0.8s linear infinite"
                    }}
                />

                <p>Checking provider access...</p>

                <style>
                    {`
                        @keyframes providerRouteSpin {
                            to {
                                transform: rotate(360deg);
                            }
                        }
                    `}
                </style>
            </div>
        );
    }

    if (destination === "allowed") {
        return <ProviderDashboard />;
    }

    return <Navigate to={destination || "/login"} replace />;
}


// ==========================================
// Main App
// ==========================================

function App() {
    return (
        <BrowserRouter>
            <Routes>

                {/* General Pages */}

                <Route
                    path="/"
                    element={<LanguageSelection />}
                />

                <Route
                    path="/home"
                    element={<Home />}
                />

                <Route
                    path="/guest-home"
                    element={<GuestHome />}
                />

                <Route
                    path="/login"
                    element={<Login />}
                />

                <Route
                    path="/register"
                    element={<Register />}
                />


                {/* Customer */}

                <Route
                    path="/customer-dashboard"
                    element={
                        <ProtectedRoute allowedRoles={["customer"]}>
                            <CustomerDashboard />
                        </ProtectedRoute>
                    }
                />


                {/* Provider */}

                <Route
                    path="/provider-business-details"
                    element={
                        <ProtectedRoute allowedRoles={["provider"]}>
                            <ProviderBusinessDetails />
                        </ProtectedRoute>
                    }
                />

                <Route
                    path="/provider-verification-pending"
                    element={
                        <ProtectedRoute allowedRoles={["provider"]}>
                            <ProviderVerificationPending />
                        </ProtectedRoute>
                    }
                />

                <Route
                    path="/provider-dashboard"
                    element={<ProtectedProviderDashboard />}
                />


                {/* Admin */}

                <Route
                    path="/admin-dashboard"
                    element={
                        <ProtectedRoute allowedRoles={["admin"]}>
                            <AdminDashboard />
                        </ProtectedRoute>
                    }
                />

                <Route
                    path="/admin/verifications"
                    element={
                        <ProtectedRoute allowedRoles={["admin"]}>
                            <AdminProviderVerifications />
                        </ProtectedRoute>
                    }
                />

                <Route
                    path="/admin/providers"
                    element={
                        <ProtectedRoute allowedRoles={["admin"]}>
                            <AdminProviders />
                        </ProtectedRoute>
                    }
                />

                <Route
                    path="/admin/customers"
                    element={
                        <ProtectedRoute allowedRoles={["admin"]}>
                            <AdminCustomers />
                        </ProtectedRoute>
                    }
                />

                <Route
                    path="/admin/bookings"
                    element={
                        <ProtectedRoute allowedRoles={["admin"]}>
                            <AdminBookings />
                        </ProtectedRoute>
                    }
                />

                {/* Admin Payments & Commission */}

                <Route
                    path="/admin/payments"
                    element={
                        <ProtectedRoute allowedRoles={["admin"]}>
                            <AdminPayments />
                        </ProtectedRoute>
                    }
                />

                {/* Admin Settings */}

                <Route
                    path="/admin/settings"
                    element={
                        <ProtectedRoute allowedRoles={["admin"]}>
                            <AdminSettings />
                        </ProtectedRoute>
                    }
                />


                {/* 404 Page */}

                <Route
                    path="*"
                    element={<Navigate to="/" replace />}
                />

            </Routes>
        </BrowserRouter>
    );
}

export default App;
