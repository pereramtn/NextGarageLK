
import { useEffect, useState } from "react";
import axios from "axios";

import {
    Settings,
    Percent,
    CalendarDays,
    Clock,
    ShieldCheck,
    Save,
    RefreshCw,
    AlertCircle,
    CheckCircle,
    Loader2,
    Users,
    Power,
    Car,
    Wallet
} from "lucide-react";

import DashboardLayout from "../../components/dashboard/DashboardLayout";
import "./AdminSettings.css";

const API_URL =
    import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const INITIAL_SETTINGS = {
    commissionRate: 10,
    commissionBillingCycle: "weekly",
    commissionPaymentDeadlineDays: 3,
    autoSuspendForOverdueCommission: true,
    providerReportThreshold: 3,
    travelFeePerKm: 0,
    minimumTravelFee: 0
};

function AdminSettings() {
    const [language] = useState(
        () => localStorage.getItem("nextgarage_language") || "en"
    );

    const isSinhala = language === "si";

    const [settings, setSettings] = useState(INITIAL_SETTINGS);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [loaded, setLoaded] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const t = {
        title: isSinhala ? "පද්ධති සැකසුම්" : "System Settings",

        subtitle: isSinhala
            ? "කොමිස්, ගෙවීම් සහ සේවා ගමන් ගාස්තු සැකසුම් කළමනාකරණය කරන්න."
            : "Manage commission, payment and service travel fee settings.",

        commission: isSinhala ? "කොමිස් සැකසුම්" : "Commission Settings",

        commissionDescription: isSinhala
            ? "Provider කොමිස් සහ සතිපතා ඉන්වොයිස් සැකසුම්."
            : "Configure provider commission and weekly invoices.",

        commissionRate: isSinhala
            ? "කොමිස් අනුපාතය (%)"
            : "Commission Rate (%)",

        rateDescription: isSinhala
            ? "සම්පූර්ණ කළ සේවාවක වටිනාකමෙන් අය කරන කොමිස් ප්‍රතිශතය."
            : "Percentage charged from each completed service.",

        billingCycle: isSinhala ? "බිල්පත් චක්‍රය" : "Billing Cycle",

        weekly: isSinhala ? "සතිපතා" : "Weekly",

        billingDescription: isSinhala
            ? "සම්පූර්ණ කළ සේවාවලට අදාළ ඉන්වොයිස් සතිපතා නිකුත් වේ."
            : "Invoices are generated weekly for completed services.",

        deadline: isSinhala
            ? "ගෙවීම සඳහා ලබාදෙන දින ගණන"
            : "Payment Deadline (Days)",

        deadlineDescription: isSinhala
            ? "ඉන්වොයිසය නිකුත් කළ පසු කොමිස් ගෙවීමට ලබාදෙන දින ගණන."
            : "Number of days providers have to pay after invoice issuance.",

        autoSuspend: isSinhala
            ? "ස්වයංක්‍රීය ගිණුම් අත්හිටුවීම"
            : "Automatic Provider Suspension",

        autoSuspendDescription: isSinhala
            ? "නියමිත කාලය තුළ කොමිස් නොගෙවූ Provider ගිණුම් තාවකාලිකව අත්හිටුවන්න."
            : "Temporarily suspend providers with overdue commission invoices.",

        reports: isSinhala
            ? "Provider වාර්තා සැකසුම්"
            : "Provider Report Settings",

        reportsDescription: isSinhala
            ? "Provider සම්බන්ධ වාර්තා සීමාව කළමනාකරණය කරන්න."
            : "Configure the provider report threshold.",

        reportThreshold: isSinhala
            ? "Provider වාර්තා සීමාව"
            : "Provider Report Threshold",

        thresholdDescription: isSinhala
            ? "Provider වාර්තා සඳහා භාවිතා කරන සීමාව."
            : "Threshold used for provider reports.",

        travel: isSinhala
            ? "ගමන් ගාස්තු සැකසුම්"
            : "Travel Fee Settings",

        travelDescription: isSinhala
            ? "Provider Garage ස්ථානයේ සිට Customer ස්ථානය දක්වා දුර අනුව ගමන් ගාස්තුව සකසන්න."
            : "Configure travel charges based on the distance from the provider garage to the customer location.",

        travelFeePerKm: isSinhala
            ? "කිලෝමීටරයකට ගාස්තුව (රු.)"
            : "Travel Fee Per Kilometer (LKR)",

        travelFeeDescription: isSinhala
            ? "සෑම කිලෝමීටරයකටම අය කරන ගාස්තුව."
            : "Amount charged for each kilometre travelled.",

        minimumTravelFee: isSinhala
            ? "අවම ගමන් ගාස්තුව (රු.)"
            : "Minimum Travel Fee (LKR)",

        minimumTravelDescription: isSinhala
            ? "දුර කුමක් වුවත් අය කරන අවම ගමන් ගාස්තුව."
            : "Minimum travel charge regardless of the calculated distance.",

        travelNote: isSinhala
            ? "Travel Fee එක Providerගේ Garage Location සහ Customerගේ Booking Location අතර දුර අනුව Backend එකෙන් ගණනය කරනු ලැබේ. Providerට මෙම ගාස්තුව වෙනස් කළ නොහැක."
            : "Travel fee is calculated by the backend using the distance between the provider garage and customer booking location. Providers cannot edit this fee.",

        save: isSinhala ? "සැකසුම් සුරකින්න" : "Save Settings",

        refresh: isSinhala ? "නැවත ලබාගන්න" : "Refresh",

        enabled: isSinhala ? "සක්‍රීයයි" : "Enabled",

        disabled: isSinhala ? "අක්‍රීයයි" : "Disabled",

        loading: isSinhala
            ? "සැකසුම් ලබාගනිමින්..."
            : "Loading settings...",

        saving: isSinhala ? "සුරකිමින්..." : "Saving...",

        success: isSinhala
            ? "සැකසුම් සාර්ථකව යාවත්කාලීන කරන ලදී."
            : "Settings updated successfully.",

        loadError: isSinhala
            ? "සැකසුම් ලබාගැනීමට නොහැකි විය."
            : "Unable to load settings.",

        saveError: isSinhala
            ? "සැකසුම් සුරැකීමට නොහැකි විය."
            : "Unable to save settings.",

        sessionError: isSinhala
            ? "Login සැසිය අවසන් වී ඇත. නැවත Login වන්න."
            : "Your login session has expired. Please log in again.",

        invalidRate: isSinhala
            ? "කොමිස් අනුපාතය 0 සහ 100 අතර විය යුතුය."
            : "Commission rate must be between 0 and 100.",

        invalidDeadline: isSinhala
            ? "ගෙවීම් කාලය දින 1 සහ 30 අතර විය යුතුය."
            : "Payment deadline must be between 1 and 30 days.",

        invalidThreshold: isSinhala
            ? "වාර්තා සීමාව 1 සහ 100 අතර පූර්ණ සංඛ්‍යාවක් විය යුතුය."
            : "Report threshold must be an integer between 1 and 100.",

        invalidTravelRate: isSinhala
            ? "කිලෝමීටරයකට ගාස්තුව 0 සහ 1,000,000 අතර විය යුතුය."
            : "Travel fee per km must be between 0 and 1,000,000.",

        invalidMinimumTravel: isSinhala
            ? "අවම ගමන් ගාස්තුව 0 සහ 10,000,000 අතර විය යුතුය."
            : "Minimum travel fee must be between 0 and 10,000,000.",

        days: isSinhala ? "දින" : "Days"
    };

    const getToken = () =>
        localStorage.getItem("nextgarage_token") ||
        sessionStorage.getItem("nextgarage_token");

    const getHeaders = () => ({
        Authorization: `Bearer ${getToken()}`
    });

    // =====================================
    // FETCH SETTINGS
    // =====================================

    const fetchSettings = async (showRefresh = false) => {
        try {
            if (showRefresh) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            setError("");
            setSuccess("");
            setLoaded(false);

            if (!getToken()) {
                setError(t.sessionError);
                return false;
            }

            const response = await axios.get(
                `${API_URL}/admin/wallet/settings`,
                {
                    headers: getHeaders()
                }
            );

            if (!response.data.success) {
                setError(response.data.message || t.loadError);
                return false;
            }

            const data = response.data.settings || response.data;

            setSettings({
                commissionRate: data.commissionRate ?? 10,

                commissionBillingCycle:
                    data.commissionBillingCycle || "weekly",

                commissionPaymentDeadlineDays:
                    data.commissionPaymentDeadlineDays ?? 3,

                autoSuspendForOverdueCommission:
                    data.autoSuspendForOverdueCommission ?? true,

                providerReportThreshold:
                    data.providerReportThreshold ?? 3,

                travelFeePerKm:
                    data.travelFeePerKm ?? 0,

                minimumTravelFee:
                    data.minimumTravelFee ?? 0
            });

            setLoaded(true);
            return true;

        } catch (err) {
            console.error(
                "Fetch admin settings error:",
                err.response?.data || err.message
            );

            setError(err.response?.data?.message || t.loadError);
            return false;

        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        fetchSettings();

        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // =====================================
    // HANDLE INPUT CHANGES
    // =====================================

    const handleChange = (field, value) => {
        setSettings((previous) => ({
            ...previous,
            [field]: value
        }));

        setSuccess("");
        setError("");
    };

    // =====================================
    // VALIDATION
    // =====================================

    const validateSettings = () => {
        const rate = Number(settings.commissionRate);

        const deadline = Number(
            settings.commissionPaymentDeadlineDays
        );

        const threshold = Number(
            settings.providerReportThreshold
        );

        const travelRate = Number(settings.travelFeePerKm);

        const minimumTravel = Number(settings.minimumTravelFee);

        if (
            settings.commissionRate === "" ||
            !Number.isFinite(rate) ||
            rate < 0 ||
            rate > 100
        ) {
            return t.invalidRate;
        }

        if (
            !Number.isInteger(deadline) ||
            deadline < 1 ||
            deadline > 30
        ) {
            return t.invalidDeadline;
        }

        if (
            !Number.isInteger(threshold) ||
            threshold < 1 ||
            threshold > 100
        ) {
            return t.invalidThreshold;
        }

        if (
            settings.travelFeePerKm === "" ||
            !Number.isFinite(travelRate) ||
            travelRate < 0 ||
            travelRate > 1000000
        ) {
            return t.invalidTravelRate;
        }

        if (
            settings.minimumTravelFee === "" ||
            !Number.isFinite(minimumTravel) ||
            minimumTravel < 0 ||
            minimumTravel > 10000000
        ) {
            return t.invalidMinimumTravel;
        }

        return "";
    };

    // =====================================
    // SAVE SETTINGS
    // =====================================

    const handleSave = async (e) => {
        e.preventDefault();

        if (!loaded || saving || refreshing) return;

        const validationError = validateSettings();

        if (validationError) {
            setError(validationError);
            setSuccess("");
            return;
        }

        if (!getToken()) {
            setError(t.sessionError);
            return;
        }

        try {
            setSaving(true);
            setError("");
            setSuccess("");

            const payload = {
                commissionRate: Number(
                    settings.commissionRate
                ),

                commissionBillingCycle: "weekly",

                commissionPaymentDeadlineDays: Number(
                    settings.commissionPaymentDeadlineDays
                ),

                autoSuspendForOverdueCommission:
                    settings.autoSuspendForOverdueCommission,

                providerReportThreshold: Number(
                    settings.providerReportThreshold
                ),

                travelFeePerKm: Number(
                    settings.travelFeePerKm
                ),

                minimumTravelFee: Number(
                    settings.minimumTravelFee
                )
            };

            const response = await axios.patch(
                `${API_URL}/admin/wallet/settings`,
                payload,
                {
                    headers: getHeaders()
                }
            );

            if (response.data.success) {
                const reloaded = await fetchSettings(true);

                if (reloaded) {
                    setSuccess(t.success);
                }
            } else {
                setError(response.data.message || t.saveError);
            }

        } catch (err) {
            console.error(
                "Save admin settings error:",
                err.response?.data || err.message
            );

            setError(err.response?.data?.message || t.saveError);

        } finally {
            setSaving(false);
        }
    };

    // =====================================
    // LOADING
    // =====================================

    if (loading) {
        return (
            <DashboardLayout role="admin" pageTitle={t.title}>
                <div className="admin-settings-page">
                    <div className="admin-settings-loading">
                        <Loader2
                            size={35}
                            className="admin-settings-spinner"
                        />

                        <p>{t.loading}</p>
                    </div>
                </div>
            </DashboardLayout>
        );
    }

    // =====================================
    // MAIN RENDER
    // =====================================

    return (
        <DashboardLayout role="admin" pageTitle={t.title}>
            <div className="admin-settings-page">

                {/* PAGE HEADER */}

                <div className="admin-settings-heading">
                    <div>
                        <div className="admin-settings-title-icon">
                            <Settings size={25} />
                        </div>

                        <h1>{t.title}</h1>
                        <p>{t.subtitle}</p>
                    </div>

                    <button
                        type="button"
                        className="admin-settings-refresh"
                        onClick={() => fetchSettings(true)}
                        disabled={refreshing || saving}
                    >
                        <RefreshCw
                            size={17}
                            className={
                                refreshing
                                    ? "admin-settings-spinner"
                                    : ""
                            }
                        />

                        {t.refresh}
                    </button>
                </div>

                {/* ERROR MESSAGE */}

                {error && (
                    <div
                        className="admin-settings-alert error"
                        role="alert"
                    >
                        <AlertCircle size={19} />
                        <span>{error}</span>
                    </div>
                )}

                {/* SUCCESS MESSAGE */}

                {success && (
                    <div
                        className="admin-settings-alert success"
                        role="status"
                    >
                        <CheckCircle size={19} />
                        <span>{success}</span>
                    </div>
                )}

                <form onSubmit={handleSave}>
                    <fieldset
                        disabled={!loaded || saving || refreshing}
                        style={{
                            border: "none",
                            padding: 0,
                            margin: 0,
                            minWidth: 0
                        }}
                    >

                        {/* COMMISSION SETTINGS */}

                        <div className="admin-settings-card">
                            <div className="admin-settings-card-heading">
                                <div className="admin-settings-card-icon commission">
                                    <Percent size={22} />
                                </div>

                                <div>
                                    <h2>{t.commission}</h2>
                                    <p>{t.commissionDescription}</p>
                                </div>
                            </div>

                            <div className="admin-settings-grid">

                                {/* COMMISSION RATE */}

                                <div className="admin-settings-field">
                                    <label htmlFor="commissionRate">
                                        <Percent size={16} />
                                        {t.commissionRate}
                                    </label>

                                    <div className="admin-settings-input-wrapper">
                                        <input
                                            id="commissionRate"
                                            type="number"
                                            min="0"
                                            max="100"
                                            step="0.01"
                                            value={settings.commissionRate}
                                            onChange={(e) =>
                                                handleChange(
                                                    "commissionRate",
                                                    e.target.value
                                                )
                                            }
                                            required
                                        />

                                        <span>%</span>
                                    </div>

                                    <small>{t.rateDescription}</small>
                                </div>

                                {/* WEEKLY BILLING */}

                                <div className="admin-settings-field">
                                    <label htmlFor="billingCycle">
                                        <CalendarDays size={16} />
                                        {t.billingCycle}
                                    </label>

                                    <select
                                        id="billingCycle"
                                        value={settings.commissionBillingCycle}
                                        disabled
                                    >
                                        <option value="weekly">
                                            {t.weekly}
                                        </option>
                                    </select>

                                    <small>{t.billingDescription}</small>
                                </div>

                                {/* PAYMENT DEADLINE */}

                                <div className="admin-settings-field">
                                    <label htmlFor="paymentDeadline">
                                        <Clock size={16} />
                                        {t.deadline}
                                    </label>

                                    <div className="admin-settings-input-wrapper">
                                        <input
                                            id="paymentDeadline"
                                            type="number"
                                            min="1"
                                            max="30"
                                            step="1"
                                            value={
                                                settings.commissionPaymentDeadlineDays
                                            }
                                            onChange={(e) =>
                                                handleChange(
                                                    "commissionPaymentDeadlineDays",
                                                    e.target.value
                                                )
                                            }
                                            required
                                        />

                                        <span>{t.days}</span>
                                    </div>

                                    <small>{t.deadlineDescription}</small>
                                </div>
                            </div>
                        </div>

                        {/* TRAVEL FEE SETTINGS */}

                        <div className="admin-settings-card">
                            <div className="admin-settings-card-heading">
                                <div className="admin-settings-card-icon travel">
                                    <Car size={22} />
                                </div>

                                <div>
                                    <h2>{t.travel}</h2>
                                    <p>{t.travelDescription}</p>
                                </div>
                            </div>

                            <div className="admin-settings-grid">

                                {/* TRAVEL FEE PER KM */}

                                <div className="admin-settings-field">
                                    <label htmlFor="travelFeePerKm">
                                        <Car size={16} />
                                        {t.travelFeePerKm}
                                    </label>

                                    <div className="admin-settings-input-wrapper">
                                        <input
                                            id="travelFeePerKm"
                                            type="number"
                                            min="0"
                                            max="1000000"
                                            step="0.01"
                                            value={settings.travelFeePerKm}
                                            onChange={(e) =>
                                                handleChange(
                                                    "travelFeePerKm",
                                                    e.target.value
                                                )
                                            }
                                            required
                                        />

                                        <span>LKR / km</span>
                                    </div>

                                    <small>{t.travelFeeDescription}</small>
                                </div>

                                {/* MINIMUM TRAVEL FEE */}

                                <div className="admin-settings-field">
                                    <label htmlFor="minimumTravelFee">
                                        <Wallet size={16} />
                                        {t.minimumTravelFee}
                                    </label>

                                    <div className="admin-settings-input-wrapper">
                                        <input
                                            id="minimumTravelFee"
                                            type="number"
                                            min="0"
                                            max="10000000"
                                            step="0.01"
                                            value={settings.minimumTravelFee}
                                            onChange={(e) =>
                                                handleChange(
                                                    "minimumTravelFee",
                                                    e.target.value
                                                )
                                            }
                                            required
                                        />

                                        <span>LKR</span>
                                    </div>

                                    <small>{t.minimumTravelDescription}</small>
                                </div>
                            </div>

                            <div className="admin-settings-travel-note">
                                <AlertCircle size={18} />
                                <span>{t.travelNote}</span>
                            </div>
                        </div>

                        {/* AUTOMATIC SUSPENSION */}

                        <div className="admin-settings-card">
                            <div className="admin-settings-card-heading">
                                <div className="admin-settings-card-icon security">
                                    <ShieldCheck size={22} />
                                </div>

                                <div>
                                    <h2>{t.autoSuspend}</h2>
                                    <p>{t.autoSuspendDescription}</p>
                                </div>
                            </div>

                            <div className="admin-settings-toggle-row">
                                <div className="admin-settings-toggle-info">
                                    <div className="admin-settings-toggle-icon">
                                        <Power size={21} />
                                    </div>

                                    <div>
                                        <strong>{t.autoSuspend}</strong>
                                        <p>{t.autoSuspendDescription}</p>
                                    </div>
                                </div>

                                <label className="admin-settings-switch">
                                    <input
                                        type="checkbox"
                                        aria-label={t.autoSuspend}
                                        checked={
                                            settings.autoSuspendForOverdueCommission
                                        }
                                        onChange={(e) =>
                                            handleChange(
                                                "autoSuspendForOverdueCommission",
                                                e.target.checked
                                            )
                                        }
                                    />

                                    <span className="admin-settings-switch-slider" />
                                </label>
                            </div>

                            <div className="admin-settings-toggle-status">
                                <span
                                    className={
                                        settings.autoSuspendForOverdueCommission
                                            ? "status-enabled"
                                            : "status-disabled"
                                    }
                                >
                                    {settings.autoSuspendForOverdueCommission
                                        ? t.enabled
                                        : t.disabled}
                                </span>
                            </div>
                        </div>

                        {/* PROVIDER REPORT SETTINGS */}

                        <div className="admin-settings-card">
                            <div className="admin-settings-card-heading">
                                <div className="admin-settings-card-icon wallet">
                                    <Users size={22} />
                                </div>

                                <div>
                                    <h2>{t.reports}</h2>
                                    <p>{t.reportsDescription}</p>
                                </div>
                            </div>

                            <div className="admin-settings-grid">
                                <div className="admin-settings-field">
                                    <label htmlFor="reportThreshold">
                                        <Users size={16} />
                                        {t.reportThreshold}
                                    </label>

                                    <div className="admin-settings-input-wrapper">
                                        <input
                                            id="reportThreshold"
                                            type="number"
                                            min="1"
                                            max="100"
                                            step="1"
                                            value={
                                                settings.providerReportThreshold
                                            }
                                            onChange={(e) =>
                                                handleChange(
                                                    "providerReportThreshold",
                                                    e.target.value
                                                )
                                            }
                                            required
                                        />
                                    </div>

                                    <small>{t.thresholdDescription}</small>
                                </div>
                            </div>
                        </div>

                        {/* SAVE BUTTON */}

                        <div className="admin-settings-save-section">
                            <button
                                type="submit"
                                className="admin-settings-save-btn"
                                disabled={
                                    saving || refreshing || !loaded
                                }
                            >
                                {saving ? (
                                    <Loader2
                                        size={19}
                                        className="admin-settings-spinner"
                                    />
                                ) : (
                                    <Save size={19} />
                                )}

                                {saving ? t.saving : t.save}
                            </button>
                        </div>
                    </fieldset>
                </form>
            </div>
        </DashboardLayout>
    );
}

export default AdminSettings;
