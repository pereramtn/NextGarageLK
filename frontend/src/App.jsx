
import { useEffect, useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate
} from "react-router-dom";
import axios from "axios";

// ==========================================
// GENERAL PAGES
// ==========================================

import LanguageSelection from "./pages/LanguageSelection";
import Home from "./pages/Home";
import GuestHome from "./pages/GuestHome";
import Login from "./pages/Login";
import Register from "./pages/Register";

// ==========================================
// CUSTOMER PAGES
// ==========================================

import CustomerDashboard from "./pages/CustomerDashboard";
import CustomerRequestProvider from "./pages/CustomerRequestProvider";
import CustomerBookings from "./pages/CustomerBookings";
import CustomerPayments from "./pages/CustomerPayments";
import CustomerReviews from "./pages/CustomerReviews";
import CustomerChat from "./pages/CustomerChat";
import CustomerNotifications from "./pages/customer/CustomerNotifications";
import CustomerProfile from "./pages/customer/CustomerProfile";

// ==========================================
// PROVIDER PAGES
// ==========================================

import ProviderBusinessDetails from "./pages/ProviderBusinessDetails";
import ProviderVerificationPending from "./pages/ProviderVerificationPending";
import ProviderDashboard from "./pages/provider/ProviderDashboard";
import ProviderCommissionPayments from "./pages/provider/ProviderCommissionPayments";
import ProviderNotifications from "./pages/provider/ProviderNotifications";
import ProviderBookings from "./pages/provider/ProviderBookings";
import ProviderReviews from "./pages/provider/ProviderReviews";
import ProviderChat from "./pages/provider/ProviderChat";
import ProviderServices from "./pages/provider/ProviderServices";
import ProviderProfile from "./pages/provider/ProviderProfile";

// ==========================================
// ADMIN PAGES
// ==========================================

import AdminProviderVerifications from "./pages/admin/AdminProviderVerifications";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminProviders from "./pages/admin/AdminProviders";
import AdminCustomers from "./pages/admin/AdminCustomers";
import AdminBookings from "./pages/admin/AdminBookings";
import AdminPayments from "./pages/admin/AdminPayments";
import AdminSettings from "./pages/admin/AdminSettings";
import AdminChat from "./pages/admin/AdminChat";
import AdminNotifications from "./pages/admin/AdminNotifications";
import AdminReports from "./pages/admin/AdminReports";
import AdminProfile from "./pages/admin/AdminProfile";

// ==========================================
// API CONFIGURATION
// ==========================================

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");

// ==========================================
// AUTHENTICATION HELPERS
// ==========================================

const getToken = () => {
  return (
    localStorage.getItem("nextgarage_token") ||
    sessionStorage.getItem("nextgarage_token")
  );
};

const getRole = () => {
  return (
    localStorage.getItem("nextgarage_role") ||
    sessionStorage.getItem("nextgarage_role")
  );
};

// ==========================================
// GENERAL PROTECTED ROUTE
// ==========================================

function ProtectedRoute({ children, allowedRoles = [] }) {
  const token = getToken();
  const role = getRole();

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (
    allowedRoles.length > 0 &&
    !allowedRoles.includes(role)
  ) {
    switch (role) {
      case "admin":
        return <Navigate to="/admin-dashboard" replace />;

      case "provider":
        return <Navigate to="/provider-dashboard" replace />;

      case "customer":
        return <Navigate to="/customer-dashboard" replace />;

      default:
        return <Navigate to="/login" replace />;
    }
  }

  return children;
}

// ==========================================
// PROVIDER DASHBOARD ACCESS PROTECTION
// ==========================================

function ProtectedProviderDashboard() {
  const [checking, setChecking] = useState(true);
  const [destination, setDestination] = useState(null);

  useEffect(() => {
    let isMounted = true;

    const checkProviderAccess = async () => {
      const token = getToken();
      const role = getRole();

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

        // Blocked or suspended providers
        if (
          provider.isBlocked === true ||
          provider.adminAccessStatus === "suspended"
        ) {
          setDestination("/provider-verification-pending");
          setChecking(false);
          return;
        }

        // Commission suspended providers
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

        // Rejected documents
        if (
          provider.verificationStatus === "rejected" ||
          provider.documentStatus === "rejected"
        ) {
          setDestination("/provider-verification-pending");
          setChecking(false);
          return;
        }

        const isApproved =
          provider.verificationStatus === "approved" &&
          provider.documentStatus === "approved" &&
          provider.isVerified === true;

        setDestination(
          isApproved
            ? "allowed"
            : "/provider-verification-pending"
        );

        setChecking(false);

      } catch (error) {
        if (!isMounted) return;

        console.error(
          "Provider access check error:",
          error
        );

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

  return (
    <Navigate
      to={destination || "/login"}
      replace
    />
  );
}

// ==========================================
// MAIN APP
// ==========================================

function App() {
  return (
    <BrowserRouter>
      <Routes>

        {/* ==================================
                    GENERAL ROUTES
                ================================== */}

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

        {/* ==================================
                    CUSTOMER ROUTES
                ================================== */}

        <Route
          path="/customer-dashboard"
          element={
            <ProtectedRoute allowedRoles={["customer"]}>
              <CustomerDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/customer/profile"
          element={
            <ProtectedRoute allowedRoles={["customer"]}>
              <CustomerProfile />
            </ProtectedRoute>
          }
        />

        <Route
          path="/customer/request-provider"
          element={
            <ProtectedRoute allowedRoles={["customer"]}>
              <CustomerRequestProvider />
            </ProtectedRoute>
          }
        />

        <Route
          path="/customer/bookings"
          element={
            <ProtectedRoute allowedRoles={["customer"]}>
              <CustomerBookings />
            </ProtectedRoute>
          }
        />

        <Route
          path="/customer/payments"
          element={
            <ProtectedRoute allowedRoles={["customer"]}>
              <CustomerPayments />
            </ProtectedRoute>
          }
        />

        <Route
          path="/customer/reviews"
          element={
            <ProtectedRoute allowedRoles={["customer"]}>
              <CustomerReviews />
            </ProtectedRoute>
          }
        />

        {/* CUSTOMER NOTIFICATIONS */}

        <Route
          path="/customer/notifications"
          element={
            <ProtectedRoute allowedRoles={["customer"]}>
              <CustomerNotifications />
            </ProtectedRoute>
          }
        />

        {/* CUSTOMER CHAT */}

        <Route
          path="/customer/chat"
          element={
            <ProtectedRoute allowedRoles={["customer"]}>
              <CustomerChat />
            </ProtectedRoute>
          }
        />

        {/* ==================================
                    PROVIDER ROUTES
                ================================== */}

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

        {/* Provider dashboard has additional approval checks */}

        <Route
          path="/provider-dashboard"
          element={
            <ProtectedRoute allowedRoles={["provider"]}>
              <ProtectedProviderDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/provider/profile"
          element={
            <ProtectedRoute allowedRoles={["provider"]}>
              <ProviderProfile />
            </ProtectedRoute>
          }
        />

        <Route
          path="/provider/commissions"
          element={
            <ProtectedRoute allowedRoles={["provider"]}>
              <ProviderCommissionPayments />
            </ProtectedRoute>
          }
        />

        <Route
          path="/provider/notifications"
          element={
            <ProtectedRoute allowedRoles={["provider"]}>
              <ProviderNotifications />
            </ProtectedRoute>
          }
        />

        <Route
          path="/provider/bookings"
          element={
            <ProtectedRoute allowedRoles={["provider"]}>
              <ProviderBookings />
            </ProtectedRoute>
          }
        />

        <Route
          path="/provider/reviews"
          element={
            <ProtectedRoute allowedRoles={["provider"]}>
              <ProviderReviews />
            </ProtectedRoute>
          }
        />

        {/* Pending and commission-suspended providers
                    must be able to contact Admin. */}

        <Route
          path="/provider/chat"
          element={
            <ProtectedRoute allowedRoles={["provider"]}>
              <ProviderChat />
            </ProtectedRoute>
          }
        />

        <Route
          path="/provider/services"
          element={
            <ProtectedRoute allowedRoles={["provider"]}>
              <ProviderServices />
            </ProtectedRoute>
          }
        />

        {/* ==================================
                    ADMIN ROUTES
                ================================== */}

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

        <Route
          path="/admin/profile"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <AdminProfile />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/payments"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <AdminPayments />
            </ProtectedRoute>
          }
        />

        {/* ADMIN REPORTS */}

        <Route
          path="/admin/reports"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <AdminReports />
            </ProtectedRoute>
          }
        />

        {/* ADMIN NOTIFICATIONS */}

        <Route
          path="/admin/notifications"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <AdminNotifications />
            </ProtectedRoute>
          }
        />

        {/* ADMIN SETTINGS */}

        <Route
          path="/admin/settings"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <AdminSettings />
            </ProtectedRoute>
          }
        />

        {/* ADMIN CHAT */}

        <Route
          path="/admin/chat"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <AdminChat />
            </ProtectedRoute>
          }
        />

        {/* ==================================
                    404 ROUTE
                ================================== */}

        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />

      </Routes>
    </BrowserRouter>
  );
}

export default App;
