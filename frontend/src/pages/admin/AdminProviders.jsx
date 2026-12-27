
import { useEffect, useState } from "react";
import axios from "axios";
import {
    Search,
    RefreshCw,
    Users,
    AlertCircle,
    ShieldCheck,
    UserX,
    Filter,
    Eye,
    Ban,
    Unlock,
    PauseCircle,
    RotateCcw,
    X,
    FileText,
    Image as ImageIcon,
    MapPin,
    Phone,
    Mail,
    CalendarDays,
    Loader2,
    Lock,
    Star,
    FileImage
} from "lucide-react";

import DashboardLayout from "../../components/dashboard/DashboardLayout";
import "./AdminProviders.css";

const API_URL =
    import.meta.env.VITE_API_URL || "http://localhost:5000/api";

function AdminProviders() {
    const [providers, setProviders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");

    const [search, setSearch] = useState("");
    const [verificationStatus, setVerificationStatus] = useState("");
    const [adminAccessStatus, setAdminAccessStatus] = useState("");

    const [selectedProvider, setSelectedProvider] = useState(null);
    const [detailsLoading, setDetailsLoading] = useState(false);

    const [actionType, setActionType] = useState("");
    const [actionProvider, setActionProvider] = useState(null);
    const [actionReason, setActionReason] = useState("");
    const [actionLoading, setActionLoading] = useState(false);
    const [actionError, setActionError] = useState("");

    const [documentLoading, setDocumentLoading] = useState("");
    const [documentPreview, setDocumentPreview] = useState(null);

    const [language] = useState(
        localStorage.getItem("nextgarage_language") || "en"
    );

    const isSinhala = language === "si";

    const t = {
        title: isSinhala ? "සේවා සපයන්නන්" : "Providers Management",
        subtitle: isSinhala
            ? "ලියාපදිංචි වී ඇති සියලුම සේවා සපයන්නන් කළමනාකරණය කරන්න."
            : "View and manage all registered service providers.",

        search: isSinhala
            ? "නම, දුරකථන අංකය හෝ ව්‍යාපාර නාමය සොයන්න..."
            : "Search name, phone or business name...",

        verification: isSinhala ? "සත්‍යාපන තත්ත්වය" : "Verification Status",
        access: isSinhala ? "ගිණුම් ප්‍රවේශය" : "Account Access",
        all: isSinhala ? "සියල්ල" : "All",
        pending: isSinhala ? "අපේක්ෂිත" : "Pending",
        approved: isSinhala ? "අනුමත" : "Approved",
        rejected: isSinhala ? "ප්‍රතික්ෂේපිත" : "Rejected",
        allowed: isSinhala ? "අවසර ලබාදී ඇත" : "Allowed",
        suspended: isSinhala ? "අත්හිටුවා ඇත" : "Suspended",

        total: isSinhala ? "මුළු සේවා සපයන්නන්" : "Total Providers",
        suspendedTotal: isSinhala ? "අත්හිටුවූ සේවා සපයන්නන්" : "Suspended Providers",
        blockedTotal: isSinhala ? "Block කළ සේවා සපයන්නන්" : "Blocked Providers",

        provider: isSinhala ? "සේවා සපයන්නා" : "Provider",
        business: isSinhala ? "ව්‍යාපාරය" : "Business",
        phone: isSinhala ? "දුරකථන අංකය" : "Phone",
        email: isSinhala ? "විද්‍යුත් තැපෑල" : "Email",
        verificationStatusLabel: isSinhala ? "සත්‍යාපනය" : "Verification",
        accountStatus: isSinhala ? "ගිණුම් තත්ත්වය" : "Account Status",
        availability: isSinhala ? "ලබාගත හැකිද?" : "Availability",
        online: "Online",
        offline: "Offline",

        noProviders: isSinhala
            ? "සේවා සපයන්නන් හමු නොවීය."
            : "No providers found.",

        loading: isSinhala
            ? "සේවා සපයන්නන් ලබාගනිමින්..."
            : "Loading providers...",

        error: isSinhala
            ? "සේවා සපයන්නන් ලබාගැනීමට නොහැකි විය."
            : "Unable to load providers.",

        retry: isSinhala ? "නැවත උත්සාහ කරන්න" : "Try Again",
        refresh: isSinhala ? "නැවත ලබාගන්න" : "Refresh",
        filters: isSinhala ? "සෙවුම් සහ පෙරහන්" : "Search & Filters",
        registered: isSinhala ? "ලියාපදිංචි දිනය" : "Registered Date",
        actions: isSinhala ? "ක්‍රියාමාර්ග" : "Actions",

        viewDetails: isSinhala ? "විස්තර බලන්න" : "View Details",
        temporarySuspend: isSinhala
            ? "තාවකාලිකව අත්හිටුවන්න"
            : "Temporarily Suspend",

        restore: isSinhala ? "නැවත සක්‍රිය කරන්න" : "Restore Access",
        block: isSinhala ? "Block කරන්න" : "Block Provider",
        unblock: isSinhala ? "Unblock කරන්න" : "Unblock Provider",

        details: isSinhala ? "සේවා සපයන්නාගේ විස්තර" : "Provider Details",
        close: isSinhala ? "වසන්න" : "Close",

        reason: isSinhala ? "හේතුව" : "Reason",
        reasonPlaceholder: isSinhala
            ? "මෙම ක්‍රියාමාර්ගයට හේතුව ඇතුළත් කරන්න..."
            : "Enter the reason for this action...",

        confirm: isSinhala ? "තහවුරු කරන්න" : "Confirm",
        cancel: isSinhala ? "අවලංගු කරන්න" : "Cancel",

        noReason: isSinhala
            ? "කරුණාකර හේතුවක් ඇතුළත් කරන්න."
            : "Please enter a reason.",

        success: isSinhala
            ? "ක්‍රියාමාර්ගය සාර්ථකයි."
            : "Action completed successfully.",

        documents: isSinhala ? "ලේඛන සහ ඡායාරූප" : "Documents & Photos",
        nicFront: isSinhala ? "NIC ඉදිරිපස" : "NIC Front",
        nicBack: isSinhala ? "NIC පිටුපස" : "NIC Back",

        businessDocument: isSinhala
            ? "ව්‍යාපාර ලියාපදිංචි ලේඛනය"
            : "Business Registration Document",

        garagePhotos: isSinhala ? "ගරාජ් ඡායාරූප" : "Garage Photos",
        openDocument: isSinhala ? "ලේඛනය බලන්න" : "Preview",
        noDocument: isSinhala ? "ලේඛනයක් නැත" : "Not provided",

        basicInformation: isSinhala ? "මූලික විස්තර" : "Basic Information",
        businessInformation: isSinhala ? "ව්‍යාපාරික විස්තර" : "Business Information",
        address: isSinhala ? "ලිපිනය" : "Address",
        description: isSinhala ? "විස්තරය" : "Description",

        documentStatus: isSinhala ? "ලේඛන තත්ත්වය" : "Document Status",
        accountAccess: isSinhala ? "ගිණුම් ප්‍රවේශය" : "Account Access",
        availabilityStatus: isSinhala ? "ලබාගත හැකි තත්ත්වය" : "Availability",

        rejectionReason: isSinhala ? "ප්‍රතික්ෂේප කිරීමට හේතුව" : "Rejection Reason",
        suspensionReason: isSinhala ? "අත්හිටුවීමට හේතුව" : "Suspension Reason",

        rating: isSinhala ? "සාමාන්‍ය ඇගයීම" : "Average Rating",
        reviews: isSinhala ? "සමාලෝචන" : "Total Reviews",

        location: isSinhala ? "ස්ථානය" : "Location",
        latitude: isSinhala ? "අක්ෂාංශ" : "Latitude",
        longitude: isSinhala ? "දේශාංශ" : "Longitude",

        noDetails: isSinhala
            ? "විස්තර ලබාගැනීමට නොහැකි විය."
            : "Unable to load provider details.",

        documentError: isSinhala
            ? "ලේඛනය විවෘත කිරීමට නොහැකි විය."
            : "Unable to preview document.",

        blocked: isSinhala ? "Block කර ඇත" : "Blocked",
        notBlocked: isSinhala ? "Block කර නැත" : "Not blocked",

        preview: isSinhala ? "ලේඛන පෙරදසුන" : "Document Preview",
        closePreview: isSinhala ? "පෙරදසුන වසන්න" : "Close Preview",
        previewUnavailable: isSinhala
            ? "මෙම ලේඛනය පෙරදසුන් කළ නොහැක."
            : "Preview is not available for this file."
    };

    const getToken = () => {
        return (
            localStorage.getItem("nextgarage_token") ||
            sessionStorage.getItem("nextgarage_token")
        );
    };

    const getHeaders = () => ({
        Authorization: `Bearer ${getToken()}`
    });

    // =====================================
    // SUMMARY COUNTS
    // =====================================

    const totalProviders = providers.length;

    const suspendedProviders = providers.filter(
        (provider) =>
            !provider.isBlocked &&
            provider.adminAccessStatus === "suspended"
    ).length;

    const blockedProviders = providers.filter(
        (provider) => provider.isBlocked === true
    ).length;

    // =====================================
    // FETCH PROVIDERS
    // =====================================

    const fetchProviders = async (showRefresh = false) => {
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
                        ? "ඔබගේ Login සැසිය අවසන් වී ඇත. නැවත Login වන්න."
                        : "Your login session has expired. Please log in again."
                );

                setProviders([]);
                return;
            }

            const params = {};

            if (search.trim()) params.search = search.trim();
            if (verificationStatus) {
                params.verificationStatus = verificationStatus;
            }
            if (adminAccessStatus) {
                params.adminAccessStatus = adminAccessStatus;
            }

            const response = await axios.get(
                `${API_URL}/admin/providers`,
                {
                    headers: getHeaders(),
                    params
                }
            );

            if (response.data.success) {
                setProviders(response.data.providers || []);
            } else {
                setProviders([]);
                setError(t.error);
            }
        } catch (err) {
            console.error(
                "Fetch providers error:",
                err.response?.data || err.message
            );

            setProviders([]);
            setError(err.response?.data?.message || t.error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        fetchProviders();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [search, verificationStatus, adminAccessStatus]);

    // =====================================
    // CLEAN UP PREVIEW URL
    // =====================================

    useEffect(() => {
        return () => {
            if (documentPreview?.url) {
                URL.revokeObjectURL(documentPreview.url);
            }
        };
    }, [documentPreview]);

    const closeDocumentPreview = () => {
        if (documentPreview?.url) {
            URL.revokeObjectURL(documentPreview.url);
        }

        setDocumentPreview(null);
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

    const getVerificationClass = (status) => {
        return ["approved", "pending", "rejected"].includes(status)
            ? status
            : "unknown";
    };

    const getVerificationLabel = (status) => {
        if (status === "approved") return t.approved;
        if (status === "rejected") return t.rejected;
        if (status === "pending") return t.pending;
        return status || "-";
    };

    const getAccessLabel = (status) => {
        if (status === "suspended") return t.suspended;
        if (status === "allowed") return t.allowed;
        return status || "-";
    };

    const getStatusBadge = (status) => (
        <span className={`admin-provider-status ${getVerificationClass(status)}`}>
            {getVerificationLabel(status)}
        </span>
    );

    // =====================================
    // VIEW PROVIDER DETAILS
    // =====================================

    const openProviderDetails = async (providerId) => {
        try {
            setDetailsLoading(true);
            setSelectedProvider(null);
            closeDocumentPreview();

            const response = await axios.get(
                `${API_URL}/admin/providers/${providerId}`,
                { headers: getHeaders() }
            );

            if (response.data.success) {
                setSelectedProvider(
                    response.data.provider || response.data
                );
            } else {
                alert(t.noDetails);
            }
        } catch (err) {
            console.error(
                "Provider details error:",
                err.response?.data || err.message
            );

            alert(err.response?.data?.message || t.noDetails);
        } finally {
            setDetailsLoading(false);
        }
    };

    // =====================================
    // INLINE DOCUMENT PREVIEW
    // =====================================

    const openProviderDocument = async (
        providerId,
        documentType,
        index = null,
        title = ""
    ) => {
        const key = `${documentType}-${index ?? ""}`;

        try {
            setDocumentLoading(key);
            closeDocumentPreview();

            let url =
                `${API_URL}/admin/providers/${providerId}/documents/${documentType}`;

            if (index !== null) {
                url += `/${index}`;
            }

            const response = await axios.get(url, {
                headers: getHeaders(),
                responseType: "blob"
            });

            const blob = response.data;
            const contentType =
                response.headers["content-type"] ||
                blob.type ||
                "application/octet-stream";

            const blobUrl = URL.createObjectURL(
                new Blob([blob], { type: contentType })
            );

            const isImage = contentType.startsWith("image/");
            const isPdf =
                contentType.includes("pdf") ||
                contentType.includes("application/octet-stream") &&
                title.toLowerCase().includes("document");

            setDocumentPreview({
                url: blobUrl,
                type: isImage ? "image" : isPdf ? "pdf" : "other",
                title: title || t.preview,
                contentType
            });
        } catch (err) {
            console.error(
                "Open document error:",
                err.response?.data || err.message
            );

            alert(t.documentError);
        } finally {
            setDocumentLoading("");
        }
    };

    // =====================================
    // ACTION MODAL
    // =====================================

    const openActionModal = (type, provider) => {
        setActionType(type);
        setActionProvider(provider);
        setActionReason("");
        setActionError("");
    };

    const closeActionModal = () => {
        if (actionLoading) return;

        setActionType("");
        setActionProvider(null);
        setActionReason("");
        setActionError("");
    };

    // =====================================
    // ADMIN PROVIDER ACTION
    // =====================================

    const submitProviderAction = async () => {
        if (!actionProvider) return;

        const requiresReason = ["suspend", "block"].includes(actionType);

        if (requiresReason && !actionReason.trim()) {
            setActionError(t.noReason);
            return;
        }

        const endpointMap = {
            suspend: "suspend",
            restore: "restore",
            block: "block",
            unblock: "unblock"
        };

        try {
            setActionLoading(true);
            setActionError("");

            const endpoint = endpointMap[actionType];

            const payload = requiresReason
                ? { reason: actionReason.trim() }
                : {};

            const response = await axios.patch(
                `${API_URL}/admin/providers/${actionProvider._id}/${endpoint}`,
                payload,
                { headers: getHeaders() }
            );

            if (response.data.success) {
                const updatedProvider = response.data.provider;

                setActionType("");
                setActionProvider(null);
                setActionReason("");
                setActionError("");

                if (
                    selectedProvider &&
                    selectedProvider._id === actionProvider._id
                ) {
                    setSelectedProvider((previous) => ({
                        ...previous,
                        ...(updatedProvider || {})
                    }));
                }

                await fetchProviders(true);

                alert(response.data.message || t.success);
            } else {
                setActionError(response.data.message || t.error);
            }
        } catch (err) {
            console.error(
                "Provider action error:",
                err.response?.data || err.message
            );

            setActionError(
                err.response?.data?.message || t.error
            );
        } finally {
            setActionLoading(false);
        }
    };

    const getActionHeading = () => {
        const names = {
            suspend: isSinhala
                ? "තාවකාලිකව අත්හිටුවීම"
                : "Temporarily Suspend Provider",

            restore: isSinhala
                ? "ප්‍රවේශය නැවත ලබාදීම"
                : "Restore Provider Access",

            block: isSinhala
                ? "Provider Block කිරීම"
                : "Block Provider",

            unblock: isSinhala
                ? "Provider Unblock කිරීම"
                : "Unblock Provider"
        };

        return names[actionType] || "";
    };

    const getActionDescription = () => {
        const descriptions = {
            suspend: isSinhala
                ? "මෙම Providerගේ account access තාවකාලිකව අත්හිටුවනු ඇත."
                : "This provider's account access will be temporarily suspended.",

            restore: isSinhala
                ? "මෙම Providerගේ account access නැවත ලබාදෙනු ඇත. ඔහුට නැවත Online වීමට හැකි වේ."
                : "This provider's account access will be restored. They can activate their availability again.",

            block: isSinhala
                ? "මෙම Providerගේ account එක block කරනු ඇත. නැවත භාවිතයට ගැනීමට Admin විසින් unblock කළ යුතුය."
                : "This provider will be blocked. An admin must unblock the account before access can be restored.",

            unblock: isSinhala
                ? "මෙම Providerගේ permanent block එක ඉවත් කරනු ඇත. ඉන්පසු access restore කළ යුතුය."
                : "The permanent block will be removed. Admin must then restore access separately."
        };

        return descriptions[actionType] || "";
    };

    const details = selectedProvider;
    const providerDocuments = details?.documents || {};

    // =====================================
    // DOCUMENT ITEM
    // =====================================

    const renderDocument = (type, label, file) => {
        const key = `${type}-`;

        return (
            <div className="provider-document-item" key={type}>
                <div>
                    <FileText size={19} />
                    <span>{label}</span>
                </div>

                {file ? (
                    <button
                        type="button"
                        onClick={() =>
                            openProviderDocument(
                                details._id,
                                type,
                                null,
                                label
                            )
                        }
                        disabled={documentLoading === key}
                    >
                        {documentLoading === key ? (
                            <Loader2 size={15} className="provider-spin" />
                        ) : (
                            <Eye size={15} />
                        )}
                        {t.openDocument}
                    </button>
                ) : (
                    <span className="provider-no-document">
                        {t.noDocument}
                    </span>
                )}
            </div>
        );
    };

    return (
        <DashboardLayout role="admin" pageTitle={t.title}>
            <div className="admin-providers-page">

                {/* PAGE HEADING */}

                <div className="admin-providers-heading">
                    <div>
                        <h1>{t.title}</h1>
                        <p>{t.subtitle}</p>
                    </div>

                    <button
                        type="button"
                        className="admin-providers-refresh"
                        onClick={() => fetchProviders(true)}
                        disabled={loading || refreshing}
                        title={t.refresh}
                    >
                        <RefreshCw
                            size={18}
                            className={refreshing ? "refresh-spinning" : ""}
                        />
                        <span>{t.refresh}</span>
                    </button>
                </div>

                {/* SUMMARY CARDS */}

                <div className="admin-provider-summary-grid">

                    <div className="admin-provider-summary-card total">
                        <div className="provider-summary-icon">
                            <Users size={25} />
                        </div>
                        <div>
                            <p>{t.total}</p>
                            <h2>{totalProviders}</h2>
                        </div>
                    </div>

                    <div className="admin-provider-summary-card suspended">
                        <div className="provider-summary-icon">
                            <PauseCircle size={25} />
                        </div>
                        <div>
                            <p>{t.suspendedTotal}</p>
                            <h2>{suspendedProviders}</h2>
                        </div>
                    </div>

                    <div className="admin-provider-summary-card blocked">
                        <div className="provider-summary-icon">
                            <Lock size={25} />
                        </div>
                        <div>
                            <p>{t.blockedTotal}</p>
                            <h2>{blockedProviders}</h2>
                        </div>
                    </div>

                </div>

                {/* SEARCH AND FILTERS */}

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
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>

                        <select
                            value={verificationStatus}
                            onChange={(e) => setVerificationStatus(e.target.value)}
                        >
                            <option value="">{t.verification}: {t.all}</option>
                            <option value="pending">{t.pending}</option>
                            <option value="approved">{t.approved}</option>
                            <option value="rejected">{t.rejected}</option>
                        </select>

                        <select
                            value={adminAccessStatus}
                            onChange={(e) => setAdminAccessStatus(e.target.value)}
                        >
                            <option value="">{t.access}: {t.all}</option>
                            <option value="allowed">{t.allowed}</option>
                            <option value="suspended">{t.suspended}</option>
                        </select>
                    </div>
                </div>

                {/* PROVIDERS TABLE */}

                <div className="admin-providers-table-card">
                    <div className="admin-providers-table-heading">
                        <div>
                            <h2>{t.title}</h2>
                            <span>{providers.length} {t.total}</span>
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
                                onClick={() => fetchProviders()}
                            >
                                {t.retry}
                            </button>
                        </div>
                    ) : providers.length === 0 ? (
                        <div className="admin-providers-empty">
                            <Users size={42} />
                            <p>{t.noProviders}</p>
                        </div>
                    ) : (
                        <div className="admin-providers-table-wrapper">
                            <table className="admin-providers-table">
                                <thead>
                                    <tr>
                                        <th>{t.provider}</th>
                                        <th>{t.business}</th>
                                        <th>{t.phone}</th>
                                        <th>{t.email}</th>
                                        <th>{t.verificationStatusLabel}</th>
                                        <th>{t.accountStatus}</th>
                                        <th>{t.availability}</th>
                                        <th>{t.registered}</th>
                                        <th>{t.actions}</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {providers.map((provider) => (
                                        <tr key={provider._id}>
                                            <td>
                                                <div className="admin-provider-name">
                                                    <div className="admin-provider-avatar">
                                                        {(provider.name || "P")
                                                            .charAt(0)
                                                            .toUpperCase()}
                                                    </div>
                                                    <strong>{provider.name || "-"}</strong>
                                                </div>
                                            </td>

                                            <td>{provider.businessName || "-"}</td>
                                            <td>{provider.phone || "-"}</td>
                                            <td>{provider.email || "-"}</td>

                                            <td>
                                                {getStatusBadge(provider.verificationStatus)}
                                            </td>

                                            <td>
                                                <span
                                                    className={`admin-provider-access ${
                                                        provider.isBlocked
                                                            ? "blocked"
                                                            : provider.adminAccessStatus === "suspended"
                                                                ? "suspended"
                                                                : "allowed"
                                                    }`}
                                                >
                                                    {provider.isBlocked ? (
                                                        <Ban size={13} />
                                                    ) : provider.adminAccessStatus === "suspended" ? (
                                                        <UserX size={13} />
                                                    ) : (
                                                        <ShieldCheck size={13} />
                                                    )}

                                                    {provider.isBlocked
                                                        ? t.blocked
                                                        : getAccessLabel(provider.adminAccessStatus)}
                                                </span>
                                            </td>

                                            <td>
                                                <span
                                                    className={`admin-provider-availability ${
                                                        provider.isActive ? "online" : "offline"
                                                    }`}
                                                >
                                                    {provider.isActive ? t.online : t.offline}
                                                </span>
                                            </td>

                                            <td>{formatDate(provider.createdAt)}</td>

                                            <td>
                                                <div className="admin-provider-actions">
                                                    <button
                                                        type="button"
                                                        className="provider-action-btn view"
                                                        title={t.viewDetails}
                                                        onClick={() => openProviderDetails(provider._id)}
                                                    >
                                                        <Eye size={16} />
                                                    </button>

                                                    {!provider.isBlocked &&
                                                        provider.adminAccessStatus !== "suspended" && (
                                                            <button
                                                                type="button"
                                                                className="provider-action-btn suspend"
                                                                title={t.temporarySuspend}
                                                                onClick={() =>
                                                                    openActionModal("suspend", provider)
                                                                }
                                                            >
                                                                <PauseCircle size={16} />
                                                            </button>
                                                        )}

                                                    {!provider.isBlocked &&
                                                        provider.adminAccessStatus === "suspended" && (
                                                            <button
                                                                type="button"
                                                                className="provider-action-btn restore"
                                                                title={t.restore}
                                                                onClick={() =>
                                                                    openActionModal("restore", provider)
                                                                }
                                                            >
                                                                <RotateCcw size={16} />
                                                            </button>
                                                        )}

                                                    {!provider.isBlocked ? (
                                                        <button
                                                            type="button"
                                                            className="provider-action-btn block"
                                                            title={t.block}
                                                            onClick={() =>
                                                                openActionModal("block", provider)
                                                            }
                                                        >
                                                            <Ban size={16} />
                                                        </button>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            className="provider-action-btn unblock"
                                                            title={t.unblock}
                                                            onClick={() =>
                                                                openActionModal("unblock", provider)
                                                            }
                                                        >
                                                            <Unlock size={16} />
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                {/* PROVIDER DETAILS MODAL */}

                {(detailsLoading || details) && (
                    <div
                        className="provider-modal-overlay"
                        onMouseDown={(e) => {
                            if (
                                e.target === e.currentTarget &&
                                !detailsLoading
                            ) {
                                setSelectedProvider(null);
                                closeDocumentPreview();
                            }
                        }}
                    >
                        <div className="provider-details-modal">

                            <div className="provider-modal-header">
                                <div>
                                    <h2>{t.details}</h2>
                                    <p>
                                        {details?.name ||
                                            (isSinhala
                                                ? "විස්තර ලබාගනිමින්..."
                                                : "Loading details...")}
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    className="provider-modal-close"
                                    onClick={() => {
                                        setSelectedProvider(null);
                                        closeDocumentPreview();
                                    }}
                                    disabled={detailsLoading}
                                >
                                    <X size={21} />
                                </button>
                            </div>

                            {detailsLoading ? (
                                <div className="provider-modal-loading">
                                    <Loader2 size={32} className="provider-spin" />
                                    <p>{t.loading}</p>
                                </div>
                            ) : details && (
                                <div className="provider-details-content">

                                    {/* BASIC INFORMATION */}

                                    <section className="provider-details-section">
                                        <h3>{t.basicInformation}</h3>

                                        <div className="provider-details-grid">
                                            <div>
                                                <label>{t.provider}</label>
                                                <strong>{details.name || "-"}</strong>
                                            </div>

                                            <div>
                                                <label>{t.phone}</label>
                                                <strong>
                                                    <Phone size={14} />
                                                    {details.phone || "-"}
                                                </strong>
                                            </div>

                                            <div>
                                                <label>{t.email}</label>
                                                <strong>
                                                    <Mail size={14} />
                                                    {details.email || "-"}
                                                </strong>
                                            </div>

                                            <div>
                                                <label>{t.registered}</label>
                                                <strong>
                                                    <CalendarDays size={14} />
                                                    {formatDate(details.createdAt)}
                                                </strong>
                                            </div>
                                        </div>
                                    </section>

                                    {/* BUSINESS INFORMATION */}

                                    <section className="provider-details-section">
                                        <h3>{t.businessInformation}</h3>

                                        <div className="provider-details-grid">
                                            <div>
                                                <label>{t.business}</label>
                                                <strong>{details.businessName || "-"}</strong>
                                            </div>

                                            <div>
                                                <label>{t.address}</label>
                                                <strong>
                                                    <MapPin size={14} />
                                                    {details.businessAddress || "-"}
                                                </strong>
                                            </div>

                                            <div className="provider-detail-full">
                                                <label>{t.description}</label>
                                                <strong>{details.businessDescription || "-"}</strong>
                                            </div>
                                        </div>
                                    </section>

                                    {/* ACCOUNT STATUS */}

                                    <section className="provider-details-section">
                                        <h3>{t.accountStatus}</h3>

                                        <div className="provider-details-grid">
                                            <div>
                                                <label>{t.verification}</label>
                                                {getStatusBadge(details.verificationStatus)}
                                            </div>

                                            <div>
                                                <label>{t.documentStatus}</label>
                                                <strong>{details.documentStatus || "-"}</strong>
                                            </div>

                                            <div>
                                                <label>{t.accountAccess}</label>
                                                <strong>
                                                    {details.isBlocked
                                                        ? t.blocked
                                                        : getAccessLabel(details.adminAccessStatus)}
                                                </strong>
                                            </div>

                                            <div>
                                                <label>{t.availabilityStatus}</label>
                                                <strong>
                                                    {details.isActive ? t.online : t.offline}
                                                </strong>
                                            </div>

                                            <div>
                                                <label>{t.rating}</label>
                                                <strong>
                                                    <Star size={14} />
                                                    {Number(details.averageRating || 0).toFixed(1)} / 5
                                                </strong>
                                            </div>

                                            <div>
                                                <label>{t.reviews}</label>
                                                <strong>{details.totalReviews || 0}</strong>
                                            </div>

                                            {details.rejectionReason && (
                                                <div className="provider-detail-full">
                                                    <label>{t.rejectionReason}</label>
                                                    <strong>{details.rejectionReason}</strong>
                                                </div>
                                            )}

                                            {details.suspensionReason && (
                                                <div className="provider-detail-full">
                                                    <label>{t.suspensionReason}</label>
                                                    <strong>{details.suspensionReason}</strong>
                                                </div>
                                            )}
                                        </div>
                                    </section>

                                    {/* LOCATION */}

                                    <section className="provider-details-section">
                                        <h3>{t.location}</h3>

                                        <div className="provider-details-grid">
                                            <div>
                                                <label>{t.longitude}</label>
                                                <strong>
                                                    {details.location?.coordinates?.[0] ?? "-"}
                                                </strong>
                                            </div>

                                            <div>
                                                <label>{t.latitude}</label>
                                                <strong>
                                                    {details.location?.coordinates?.[1] ?? "-"}
                                                </strong>
                                            </div>
                                        </div>
                                    </section>

                                    {/* DOCUMENTS */}

                                    <section className="provider-details-section">
                                        <h3>{t.documents}</h3>

                                        <div className="provider-document-list">
                                            {renderDocument(
                                                "nicFront",
                                                t.nicFront,
                                                providerDocuments.nicFront
                                            )}

                                            {renderDocument(
                                                "nicBack",
                                                t.nicBack,
                                                providerDocuments.nicBack
                                            )}

                                            {renderDocument(
                                                "businessDocument",
                                                t.businessDocument,
                                                providerDocuments.businessDocument
                                            )}

                                            <div className="provider-garage-images">
                                                <h4>
                                                    <ImageIcon size={17} />
                                                    {t.garagePhotos}
                                                </h4>

                                                {Array.isArray(details.garageImages) &&
                                                details.garageImages.length > 0 ? (
                                                    <div className="provider-garage-image-list">
                                                        {details.garageImages.map((image, index) => (
                                                            <button
                                                                type="button"
                                                                key={`${index}-${image}`}
                                                                onClick={() =>
                                                                    openProviderDocument(
                                                                        details._id,
                                                                        "garageImage",
                                                                        index,
                                                                        `${t.garagePhotos} ${index + 1}`
                                                                    )
                                                                }
                                                                disabled={
                                                                    documentLoading ===
                                                                    `garageImage-${index}`
                                                                }
                                                            >
                                                                {documentLoading ===
                                                                `garageImage-${index}` ? (
                                                                    <Loader2
                                                                        size={15}
                                                                        className="provider-spin"
                                                                    />
                                                                ) : (
                                                                    <ImageIcon size={15} />
                                                                )}

                                                                {t.garagePhotos} {index + 1}
                                                            </button>
                                                        ))}
                                                    </div>
                                                ) : (
                                                    <span className="provider-no-document">
                                                        {t.noDocument}
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        {/* INLINE DOCUMENT PREVIEW */}

                                        {documentPreview && (
                                            <div className="provider-inline-preview">
                                                <div className="provider-inline-preview-header">
                                                    <div>
                                                        <FileImage size={19} />
                                                        <div>
                                                            <h4>{t.preview}</h4>
                                                            <p>{documentPreview.title}</p>
                                                        </div>
                                                    </div>

                                                    <button
                                                        type="button"
                                                        onClick={closeDocumentPreview}
                                                        title={t.closePreview}
                                                    >
                                                        <X size={19} />
                                                    </button>
                                                </div>

                                                <div className="provider-inline-preview-body">
                                                    {documentPreview.type === "image" ? (
                                                        <img
                                                            src={documentPreview.url}
                                                            alt={documentPreview.title}
                                                        />
                                                    ) : documentPreview.type === "pdf" ? (
                                                        <iframe
                                                            src={documentPreview.url}
                                                            title={documentPreview.title}
                                                            className="provider-pdf-preview"
                                                        />
                                                    ) : (
                                                        <div className="provider-preview-unavailable">
                                                            <FileText size={35} />
                                                            <p>{t.previewUnavailable}</p>
                                                            <a
                                                                href={documentPreview.url}
                                                                download={documentPreview.title}
                                                            >
                                                                {t.openDocument}
                                                            </a>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        )}
                                    </section>

                                    {/* PROVIDER ACTIONS */}

                                    <div className="provider-details-footer">
                                        {!details.isBlocked &&
                                            details.adminAccessStatus !== "suspended" && (
                                                <button
                                                    type="button"
                                                    className="provider-modal-action suspend"
                                                    onClick={() =>
                                                        openActionModal("suspend", details)
                                                    }
                                                >
                                                    <PauseCircle size={17} />
                                                    {t.temporarySuspend}
                                                </button>
                                            )}

                                        {!details.isBlocked &&
                                            details.adminAccessStatus === "suspended" && (
                                                <button
                                                    type="button"
                                                    className="provider-modal-action restore"
                                                    onClick={() =>
                                                        openActionModal("restore", details)
                                                    }
                                                >
                                                    <RotateCcw size={17} />
                                                    {t.restore}
                                                </button>
                                            )}

                                        {!details.isBlocked ? (
                                            <button
                                                type="button"
                                                className="provider-modal-action block"
                                                onClick={() =>
                                                    openActionModal("block", details)
                                                }
                                            >
                                                <Ban size={17} />
                                                {t.block}
                                            </button>
                                        ) : (
                                            <button
                                                type="button"
                                                className="provider-modal-action unblock"
                                                onClick={() =>
                                                    openActionModal("unblock", details)
                                                }
                                            >
                                                <Unlock size={17} />
                                                {t.unblock}
                                            </button>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* ACTION CONFIRMATION MODAL */}

                {actionType && (
                    <div className="provider-modal-overlay">
                        <div className="provider-action-modal">
                            <div className="provider-modal-header">
                                <div>
                                    <h2>{getActionHeading()}</h2>
                                    <p>{actionProvider?.name || "-"}</p>
                                </div>

                                <button
                                    type="button"
                                    className="provider-modal-close"
                                    onClick={closeActionModal}
                                    disabled={actionLoading}
                                >
                                    <X size={21} />
                                </button>
                            </div>

                            <div className="provider-action-modal-body">
                                <p>{getActionDescription()}</p>

                                {["suspend", "block"].includes(actionType) && (
                                    <div className="provider-reason-field">
                                        <label>{t.reason} *</label>

                                        <textarea
                                            value={actionReason}
                                            onChange={(e) =>
                                                setActionReason(e.target.value)
                                            }
                                            placeholder={t.reasonPlaceholder}
                                            maxLength={500}
                                            rows={4}
                                        />

                                        <small>{actionReason.length}/500</small>
                                    </div>
                                )}

                                {actionError && (
                                    <div className="provider-action-error">
                                        <AlertCircle size={17} />
                                        <span>{actionError}</span>
                                    </div>
                                )}
                            </div>

                            <div className="provider-action-modal-footer">
                                <button
                                    type="button"
                                    className="provider-modal-cancel"
                                    onClick={closeActionModal}
                                    disabled={actionLoading}
                                >
                                    {t.cancel}
                                </button>

                                <button
                                    type="button"
                                    className={`provider-modal-confirm ${actionType}`}
                                    onClick={submitProviderAction}
                                    disabled={actionLoading}
                                >
                                    {actionLoading ? (
                                        <Loader2 size={17} className="provider-spin" />
                                    ) : actionType === "restore" ||
                                      actionType === "unblock" ? (
                                        <Unlock size={17} />
                                    ) : actionType === "suspend" ? (
                                        <PauseCircle size={17} />
                                    ) : (
                                        <Ban size={17} />
                                    )}

                                    {actionLoading
                                        ? (isSinhala ? "කරමින්..." : "Processing...")
                                        : t.confirm}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

            </div>
        </DashboardLayout>
    );
}

export default AdminProviders;
