
import { useState } from "react";

import DashboardNavbar from "./DashboardNavbar";
import DashboardSidebar from "./DashboardSidebar";
import DashboardFooter from "./DashboardFooter";

import "./DashboardLayout.css";

function DashboardLayout({
    role = "provider",
    pageTitle = "Dashboard",
    children
}) {
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [sidebarOpen, setSidebarOpen] = useState(false);

    const toggleSidebar = () => {
        setSidebarCollapsed((previous) => !previous);
    };

    const handleMenuClick = () => {
        if (window.innerWidth <= 900) {
            setSidebarOpen((previous) => !previous);
        } else {
            toggleSidebar();
        }
    };

    return (
        <div
            className={`dashboard-layout ${
                sidebarCollapsed ? "sidebar-collapsed" : ""
            }`}
        >
            <DashboardSidebar
                role={role}
                isOpen={sidebarOpen}
                collapsed={sidebarCollapsed}
                onClose={() => setSidebarOpen(false)}
                onToggle={toggleSidebar}
            />

            <div className="dashboard-main-wrapper">

                <DashboardNavbar
                    pageTitle={pageTitle}
                    onMenuClick={handleMenuClick}
                />

                <main
                    className="dashboard-main-content"
                    onClick={() => {
                        if (window.innerWidth <= 900 && sidebarOpen) {
                            setSidebarOpen(false);
                        }
                    }}
                >
                    {children}
                </main>

                <DashboardFooter />

            </div>
        </div>
    );
}

export default DashboardLayout;
