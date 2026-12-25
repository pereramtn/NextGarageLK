
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Menu,
  Languages,
  LogOut,
  UserRound,
  ChevronDown
} from "lucide-react";

import "./DashboardNavbar.css";

function DashboardNavbar({ onMenuClick, pageTitle = "Dashboard" }) {
  const navigate = useNavigate();

  const [language, setLanguage] = useState(
    localStorage.getItem("nextgarage_language") || "en"
  );

  const [showProfile, setShowProfile] = useState(false);

  const account = (() => {
    try {
      return JSON.parse(
        localStorage.getItem("nextgarage_account") ||
        sessionStorage.getItem("nextgarage_account") ||
        "{}"
      );
    } catch {
      return {};
    }
  })();

  const translations = {
    en: {
      language: "Language",
      logout: "Logout"
    },
    si: {
      language: "භාෂාව",
      logout: "ඉවත් වන්න"
    }
  };

  const t = translations[language];

  const changeLanguage = () => {
    const newLanguage = language === "en" ? "si" : "en";

    localStorage.setItem("nextgarage_language", newLanguage);
    setLanguage(newLanguage);
    window.location.reload();
  };

  const handleLogout = () => {
    [
      "nextgarage_token",
      "nextgarage_role",
      "nextgarage_account"
    ].forEach((key) => {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    });

    navigate("/login", { replace: true });
  };

  const displayName =
    account.name || account.businessName || "User";

  return (
    <header className="dashboard-navbar">

      <div className="dashboard-navbar-left">

        <button
          type="button"
          className="dashboard-menu-toggle"
          onClick={onMenuClick}
          aria-label="Toggle sidebar"
        >
          <Menu size={23} />
        </button>

        <div className="dashboard-navbar-title">
          <h2>{pageTitle}</h2>
        </div>

      </div>

      <div className="dashboard-navbar-right">

        {/* Language Button */}
        <button
          type="button"
          className="dashboard-language-button"
          onClick={changeLanguage}
          title={t.language}
        >
          <Languages size={18} />
          <span>
            {language === "en" ? "සිංහල" : "English"}
          </span>
        </button>

        {/* Profile */}
        <div className="dashboard-profile-wrapper">

          <button
            type="button"
            className="dashboard-profile-button"
            onClick={() => setShowProfile((previous) => !previous)}
            aria-label="Open profile menu"
            aria-expanded={showProfile}
          >
            <div className="dashboard-profile-avatar">
              <UserRound size={22} />
            </div>

            <ChevronDown size={16} />
          </button>

          {showProfile && (
            <>
              <div
                className="dashboard-dropdown-overlay"
                onClick={() => setShowProfile(false)}
              />

              <div className="dashboard-profile-dropdown">

                <div className="dashboard-dropdown-user">

                  <div className="dashboard-dropdown-avatar">
                    <UserRound size={21} />
                  </div>

                  <div>
                    <strong>{displayName}</strong>
                    <span>
                      {account.email || account.phone || ""}
                    </span>
                  </div>

                </div>

                <button
                  type="button"
                  className="dashboard-logout-button"
                  onClick={handleLogout}
                >
                  <LogOut size={17} />
                  <span>{t.logout}</span>
                </button>

              </div>
            </>
          )}

        </div>

      </div>

    </header>
  );
}

export default DashboardNavbar;
