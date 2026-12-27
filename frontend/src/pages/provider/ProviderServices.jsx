
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import {
    Plus,
    Search,
    Wrench,
    Pencil,
    Trash2,
    X,
    Check,
    RefreshCw,
    Car,
    Tag,
    Filter,
    AlertCircle,
    CheckCircle,
    Clock,
    Power,
    Settings2
} from "lucide-react";

import DashboardLayout from "../../components/dashboard/DashboardLayout";
import "./ProviderServices.css";

const API_URL = (
    import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");

const getToken = () =>
    localStorage.getItem("nextgarage_token") ||
    sessionStorage.getItem("nextgarage_token");

const VEHICLE_OPTIONS = [
    "Car",
    "Van",
    "SUV",
    "Motorcycle",
    "Three Wheeler",
    "Lorry",
    "Bus",
    "Other"
];

const translations = {
    en: {
        title: "My Services",
        subtitle: "Manage the services offered by your garage.",
        addService: "Add New Service",
        search: "Search garage or service...",
        all: "All Services",
        available: "Available",
        unavailable: "Unavailable",
        allStatus: "All Status",
        serviceName: "Service Name",
        category: "Category",
        description: "Description",
        basePrice: "Base Price (LKR)",
        priceType: "Price Type",
        vehicleTypes: "Vehicle Types",
        fixed: "Fixed Price",
        starting_from: "Starting From",
        quote: "Request a Quote",
        save: "Save Service",
        update: "Update Service",
        cancel: "Cancel",
        edit: "Edit",
        delete: "Delete",
        noServices: "No services found",
        noServicesDesc: "Add your first service to show customers what your garage offers.",
        addFirst: "Add Your First Service",
        loading: "Loading services...",
        loadError: "Unable to load services.",
        addSuccess: "Service added successfully.",
        updateSuccess: "Service updated successfully.",
        deleteSuccess: "Service deleted successfully.",
        statusSuccess: "Service availability updated.",
        deleteTitle: "Delete this service?",
        deleteDesc: "This action cannot be undone. Are you sure you want to delete this service?",
        confirmDelete: "Yes, Delete",
        required: "Please fill in all required fields.",
        invalidPrice: "Please enter a valid price.",
        error: "Something went wrong. Please try again.",
        retry: "Try Again",
        refresh: "Refresh",
        total: "Total Services",
        availableCount: "Available Services",
        unavailableCount: "Unavailable Services",
        serviceDetails: "Service Details",
        chooseVehicles: "Select applicable vehicle types",
        noVehicles: "No vehicle types selected",
        price: "Price",
        created: "Added",
        saving: "Saving...",
        deleting: "Deleting...",
        updating: "Updating...",
        namePlaceholder: "e.g. Engine Repair",
        categoryPlaceholder: "e.g. Engine & Mechanical",
        descriptionPlaceholder: "Describe what this service includes...",
        pricePlaceholder: "Enter price",
        quoteNote: "For quote-based services, customers will need to request a price.",
        searchEmpty: "Try changing your search or filter.",
        loginRequired: "Please log in again to continue.",
        status: "Status",
        close: "Close",
        success: "Success",
        failed: "Failed",
        serviceNameRequired: "Service name is required.",
        categoryRequired: "Category is required.",
        priceRequired: "Base price is required.",
        pricePositive: "Price must be a non-negative number.",
        vehicleLimit: "You can select up to 20 vehicle types.",
        priceTypeInvalid: "Please select a valid price type."
    },

    si: {
        title: "මගේ සේවාවන්",
        subtitle: "ඔබගේ ගරාජය ලබාදෙන සේවාවන් කළමනාකරණය කරන්න.",
        addService: "නව සේවාවක් එකතු කරන්න",
        search: "Garage හෝ සේවාව සොයන්න...",
        all: "සියලුම සේවාවන්",
        available: "ලබා ගත හැකියි",
        unavailable: "ලබා ගත නොහැකියි",
        allStatus: "සියලුම තත්ත්ව",
        serviceName: "සේවාවේ නම",
        category: "වර්ගය",
        description: "විස්තරය",
        basePrice: "මූලික මිල (LKR)",
        priceType: "මිල වර්ගය",
        vehicleTypes: "වාහන වර්ග",
        fixed: "නියමිත මිල",
        starting_from: "ආරම්භක මිල",
        quote: "මිල විමසිය යුතුය",
        save: "සේවාව සුරකින්න",
        update: "සේවාව යාවත්කාලීන කරන්න",
        cancel: "අවලංගු කරන්න",
        edit: "සංස්කරණය",
        delete: "මකන්න",
        noServices: "සේවාවන් හමු නොවීය",
        noServicesDesc: "ඔබගේ ගරාජයේ සේවාවන් පෙන්වීමට පළමු සේවාව එකතු කරන්න.",
        addFirst: "පළමු සේවාව එකතු කරන්න",
        loading: "සේවාවන් ලබාගනිමින්...",
        loadError: "සේවාවන් ලබාගැනීමට නොහැකි විය.",
        addSuccess: "සේවාව සාර්ථකව එකතු කරන ලදී.",
        updateSuccess: "සේවාව සාර්ථකව යාවත්කාලීන කරන ලදී.",
        deleteSuccess: "සේවාව සාර්ථකව මකා දමන ලදී.",
        statusSuccess: "සේවාවේ තත්ත්වය යාවත්කාලීන කරන ලදී.",
        deleteTitle: "මෙම සේවාව මකා දමන්නද?",
        deleteDesc: "මෙම ක්‍රියාව නැවත වෙනස් කළ නොහැකියි. ඔබට විශ්වාසද?",
        confirmDelete: "ඔව්, මකන්න",
        required: "කරුණාකර අවශ්‍ය සියලුම තොරතුරු ඇතුළත් කරන්න.",
        invalidPrice: "නිවැරදි මිලක් ඇතුළත් කරන්න.",
        error: "දෝෂයක් ඇතිවිය. නැවත උත්සාහ කරන්න.",
        retry: "නැවත උත්සාහ කරන්න",
        refresh: "යාවත්කාලීන කරන්න",
        total: "මුළු සේවාවන්",
        availableCount: "ලබාගත හැකි සේවාවන්",
        unavailableCount: "ලබාගත නොහැකි සේවාවන්",
        serviceDetails: "සේවා විස්තර",
        chooseVehicles: "අදාළ වාහන වර්ග තෝරන්න",
        noVehicles: "වාහන වර්ග තෝරා නැත",
        price: "මිල",
        created: "එකතු කළ දිනය",
        saving: "සුරකිමින්...",
        deleting: "මකා දමමින්...",
        updating: "යාවත්කාලීන කරමින්...",
        namePlaceholder: "උදා: එන්ජින් අලුත්වැඩියාව",
        categoryPlaceholder: "උදා: එන්ජින් සහ යාන්ත්‍රික",
        descriptionPlaceholder: "මෙම සේවාවට ඇතුළත් දේ විස්තර කරන්න...",
        pricePlaceholder: "මිල ඇතුළත් කරන්න",
        quoteNote: "මෙම සේවාව සඳහා පාරිභෝගිකයා මිල විමසීමක් කළ යුතුය.",
        searchEmpty: "වෙනත් සෙවුමක් හෝ filter එකක් උත්සාහ කරන්න.",
        loginRequired: "කරුණාකර නැවත Login වන්න.",
        status: "තත්ත්වය",
        close: "වසන්න",
        success: "සාර්ථකයි",
        failed: "අසාර්ථකයි",
        serviceNameRequired: "සේවාවේ නම අවශ්‍යයි.",
        categoryRequired: "වර්ගය අවශ්‍යයි.",
        priceRequired: "මූලික මිල අවශ්‍යයි.",
        pricePositive: "මිල ශුන්‍යයට වඩා අඩු නොවිය යුතුයි.",
        vehicleLimit: "වාහන වර්ග 20ක් දක්වා තෝරාගත හැකියි.",
        priceTypeInvalid: "නිවැරදි මිල වර්ගයක් තෝරන්න."
    }
};

const emptyForm = {
    serviceName: "",
    category: "",
    description: "",
    basePrice: "",
    priceType: "fixed",
    vehicleTypes: []
};

const formatPrice = (value) =>
    `Rs. ${Number(value || 0).toLocaleString("en-LK", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    })}`;

const formatDate = (date, language) => {
    if (!date) return "-";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) return "-";

    return parsedDate.toLocaleDateString(
        language === "si" ? "si-LK" : "en-GB",
        {
            day: "2-digit",
            month: "short",
            year: "numeric"
        }
    );
};

function StatCard({ icon: Icon, label, value, type }) {
    return (
        <div className={`ps-stat-card ps-stat-${type}`}>
            <div className="ps-stat-icon">
                <Icon size={23} />
            </div>

            <div>
                <p>{label}</p>
                <h3>{value}</h3>
            </div>
        </div>
    );
}

function ProviderServices() {
    const [language, setLanguage] = useState(() =>
        localStorage.getItem("nextgarage_language") === "si" ? "si" : "en"
    );

    const t = translations[language];

    const [services, setServices] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [deleting, setDeleting] = useState(false);

    const [updatingStatus, setUpdatingStatus] = useState([]);

    const [error, setError] = useState("");
    const [notice, setNotice] = useState(null);

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");

    const [showModal, setShowModal] = useState(false);
    const [editingService, setEditingService] = useState(null);
    const [form, setForm] = useState(emptyForm);
    const [formError, setFormError] = useState("");

    const [deleteTarget, setDeleteTarget] = useState(null);

    const noticeTimerRef = useRef(null);

    // =====================================
    // LANGUAGE
    // =====================================

    useEffect(() => {
        const updateLanguage = () => {
            setLanguage(
                localStorage.getItem("nextgarage_language") === "si"
                    ? "si"
                    : "en"
            );
        };

        window.addEventListener("storage", updateLanguage);

        window.addEventListener("languageChanged", updateLanguage);

        return () => {
            window.removeEventListener("storage", updateLanguage);
            window.removeEventListener("languageChanged", updateLanguage);
        };
    }, []);

    // =====================================
    // NOTIFICATION
    // =====================================

    const showNotice = useCallback((message, type = "success") => {
        if (noticeTimerRef.current) {
            window.clearTimeout(noticeTimerRef.current);
        }

        setNotice({ message, type });

        noticeTimerRef.current = window.setTimeout(() => {
            setNotice(null);
            noticeTimerRef.current = null;
        }, 3500);
    }, []);

    useEffect(() => {
        return () => {
            if (noticeTimerRef.current) {
                window.clearTimeout(noticeTimerRef.current);
            }
        };
    }, []);

    // =====================================
    // AUTH CONFIG
    // =====================================

    const authConfig = useCallback(() => {
        const token = getToken();

        if (!token) {
            throw new Error("LOGIN_REQUIRED");
        }

        return {
            headers: {
                Authorization: `Bearer ${token}`
            }
        };
    }, []);

    const getErrorMessage = (err, fallback = t.error) => {
        if (err.message === "LOGIN_REQUIRED") {
            return t.loginRequired;
        }

        if (err.response?.status === 401) {
            return t.loginRequired;
        }

        return err.response?.data?.message || fallback;
    };

    // =====================================
    // FETCH SERVICES
    // =====================================

    const fetchServices = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const response = await axios.get(
                `${API_URL}/provider/services`,
                authConfig()
            );

            if (response.data?.success === false) {
                throw new Error(response.data.message || t.loadError);
            }

            setServices(
                Array.isArray(response.data?.services)
                    ? response.data.services
                    : []
            );
        } catch (err) {
            console.error("Fetch services error:", err);

            setError(getErrorMessage(err, t.loadError));
        } finally {
            setLoading(false);
        }
    }, [authConfig, t.loadError, t.loginRequired, t.error]);

    useEffect(() => {
        fetchServices();
    }, [fetchServices]);

    // =====================================
    // FILTER SERVICES
    // =====================================

    const filteredServices = useMemo(() => {
        const keyword = search.trim().toLowerCase();

        return services.filter((service) => {
            const matchesSearch =
                !keyword ||
                service.serviceName?.toLowerCase().includes(keyword) ||
                service.category?.toLowerCase().includes(keyword) ||
                service.description?.toLowerCase().includes(keyword);

            const matchesStatus =
                statusFilter === "all" ||
                (statusFilter === "available" && service.isAvailable) ||
                (statusFilter === "unavailable" && !service.isAvailable);

            return matchesSearch && matchesStatus;
        });
    }, [services, search, statusFilter]);

    // =====================================
    // STATISTICS
    // =====================================

    const counts = useMemo(() => ({
        total: services.length,

        available: services.filter(
            (service) => service.isAvailable
        ).length,

        unavailable: services.filter(
            (service) => !service.isAvailable
        ).length
    }), [services]);

    // =====================================
    // MODAL
    // =====================================

    const openAddModal = () => {
        setEditingService(null);
        setForm({ ...emptyForm });
        setFormError("");
        setShowModal(true);
    };

    const openEditModal = (service) => {
        setEditingService(service);

        setForm({
            serviceName: service.serviceName || "",
            category: service.category || "",
            description: service.description || "",
            basePrice: String(service.basePrice ?? ""),
            priceType: service.priceType || "fixed",
            vehicleTypes: Array.isArray(service.vehicleTypes)
                ? [...service.vehicleTypes]
                : []
        });

        setFormError("");
        setShowModal(true);
    };

    const closeModal = () => {
        if (saving) return;

        setShowModal(false);
        setEditingService(null);
        setForm({ ...emptyForm });
        setFormError("");
    };

    const updateForm = (field, value) => {
        setForm((previous) => ({
            ...previous,
            [field]: value
        }));

        setFormError("");
    };

    // =====================================
    // VEHICLE SELECTION
    // =====================================

    const toggleVehicle = (vehicle) => {
        const exists = form.vehicleTypes.includes(vehicle);

        if (!exists && form.vehicleTypes.length >= 20) {
            setFormError(t.vehicleLimit);
            return;
        }

        setForm((previous) => ({
            ...previous,
            vehicleTypes: exists
                ? previous.vehicleTypes.filter((item) => item !== vehicle)
                : [...previous.vehicleTypes, vehicle]
        }));

        setFormError("");
    };

    // =====================================
    // ADD / UPDATE SERVICE
    // =====================================

    const handleSubmit = async (event) => {
        event.preventDefault();

        if (saving) return;

        setFormError("");

        if (!form.serviceName.trim()) {
            setFormError(t.serviceNameRequired);
            return;
        }

        if (!form.category.trim()) {
            setFormError(t.categoryRequired);
            return;
        }

        const validPriceTypes = [
            "fixed",
            "starting_from",
            "quote"
        ];

        if (!validPriceTypes.includes(form.priceType)) {
            setFormError(t.priceTypeInvalid);
            return;
        }

        // Quote services do not require a customer-facing base price.
        // MongoDB still requires basePrice, therefore send 0.
        let price = 0;

        if (form.priceType !== "quote") {
            if (
                form.basePrice === "" ||
                form.basePrice === null ||
                form.basePrice === undefined
            ) {
                setFormError(t.priceRequired);
                return;
            }

            price = Number(form.basePrice);

            if (
                !Number.isFinite(price) ||
                price < 0 ||
                price > 100000000
            ) {
                setFormError(t.pricePositive);
                return;
            }
        }

        if (form.vehicleTypes.length > 20) {
            setFormError(t.vehicleLimit);
            return;
        }

        const payload = {
            serviceName: form.serviceName.trim(),
            category: form.category.trim(),
            description: form.description.trim(),
            basePrice: price,
            priceType: form.priceType,
            vehicleTypes: form.vehicleTypes
        };

        try {
            setSaving(true);

            const config = authConfig();

            if (editingService) {
                await axios.patch(
                    `${API_URL}/provider/services/${editingService._id}`,
                    payload,
                    config
                );

                showNotice(t.updateSuccess);
            } else {
                await axios.post(
                    `${API_URL}/provider/services`,
                    payload,
                    config
                );

                showNotice(t.addSuccess);
            }

            setShowModal(false);
            setEditingService(null);
            setForm({ ...emptyForm });

            await fetchServices();
        } catch (err) {
            console.error("Save service error:", err);

            setFormError(getErrorMessage(err));
        } finally {
            setSaving(false);
        }
    };

    // =====================================
    // DELETE SERVICE
    // =====================================

    const handleDelete = async () => {
        if (!deleteTarget || deleting) return;

        try {
            setDeleting(true);

            await axios.delete(
                `${API_URL}/provider/services/${deleteTarget._id}`,
                authConfig()
            );

            setServices((previous) =>
                previous.filter(
                    (service) => service._id !== deleteTarget._id
                )
            );

            setDeleteTarget(null);

            showNotice(t.deleteSuccess);
        } catch (err) {
            console.error("Delete service error:", err);

            showNotice(getErrorMessage(err), "error");
        } finally {
            setDeleting(false);
        }
    };

    // =====================================
    // AVAILABILITY TOGGLE
    // =====================================

    const toggleAvailability = async (service) => {
        const serviceId = service._id;

        // Prevent duplicate requests for the same service.
        if (updatingStatus.includes(serviceId)) return;

        const nextStatus = !service.isAvailable;

        setUpdatingStatus((previous) => [
            ...previous,
            serviceId
        ]);

        try {
            await axios.patch(
                `${API_URL}/provider/services/${serviceId}`,
                {
                    isAvailable: nextStatus
                },
                authConfig()
            );

            setServices((previous) =>
                previous.map((item) =>
                    item._id === serviceId
                        ? {
                            ...item,
                            isAvailable: nextStatus
                        }
                        : item
                )
            );

            showNotice(t.statusSuccess);
        } catch (err) {
            console.error("Availability update error:", err);

            showNotice(getErrorMessage(err), "error");
        } finally {
            setUpdatingStatus((previous) =>
                previous.filter((id) => id !== serviceId)
            );
        }
    };

    // =====================================
    // PRICE LABEL
    // =====================================

    const getPriceLabel = (priceType) => {
        if (priceType === "starting_from") return t.starting_from;

        if (priceType === "quote") return t.quote;

        return t.fixed;
    };

    // =====================================
    // RENDER
    // =====================================

    return (
        <DashboardLayout role="provider">
            <div className="provider-services-page">

                {/* PAGE HEADER */}

                <div className="ps-page-header">
                    <div>
                        <div className="ps-heading-label">
                            <Wrench size={16} />
                            <span>PROVIDER SERVICES</span>
                        </div>

                        <h1>{t.title}</h1>

                        <p>{t.subtitle}</p>
                    </div>

                    <div className="ps-header-actions">
                        <button
                            className="ps-refresh-btn"
                            onClick={fetchServices}
                            disabled={loading}
                            type="button"
                        >
                            <RefreshCw
                                size={17}
                                className={loading ? "ps-spinning" : ""}
                            />

                            {t.refresh}
                        </button>

                        <button
                            className="ps-add-btn"
                            onClick={openAddModal}
                            type="button"
                        >
                            <Plus size={19} />
                            {t.addService}
                        </button>
                    </div>
                </div>

                {/* NOTIFICATION */}

                {notice && (
                    <div
                        className={`ps-notice ps-notice-${notice.type}`}
                        role="alert"
                    >
                        {notice.type === "success"
                            ? <CheckCircle size={19} />
                            : <AlertCircle size={19} />
                        }

                        <span>{notice.message}</span>

                        <button
                            type="button"
                            onClick={() => {
                                setNotice(null);

                                if (noticeTimerRef.current) {
                                    window.clearTimeout(noticeTimerRef.current);
                                    noticeTimerRef.current = null;
                                }
                            }}
                            aria-label={t.close}
                        >
                            <X size={17} />
                        </button>
                    </div>
                )}

                {/* STATISTICS */}

                <div className="ps-stats-grid">
                    <StatCard
                        icon={Wrench}
                        label={t.total}
                        value={counts.total}
                        type="total"
                    />

                    <StatCard
                        icon={CheckCircle}
                        label={t.availableCount}
                        value={counts.available}
                        type="available"
                    />

                    <StatCard
                        icon={Clock}
                        label={t.unavailableCount}
                        value={counts.unavailable}
                        type="unavailable"
                    />
                </div>

                {/* SEARCH AND FILTER */}

                <div className="ps-toolbar">
                    <div className="ps-search-box">
                        <Search size={19} />

                        <input
                            type="text"
                            placeholder={t.search}
                            value={search}
                            onChange={(event) =>
                                setSearch(event.target.value)
                            }
                        />

                        {search && (
                            <button
                                type="button"
                                onClick={() => setSearch("")}
                                aria-label={t.close}
                            >
                                <X size={16} />
                            </button>
                        )}
                    </div>

                    <div className="ps-filter-box">
                        <Filter size={17} />

                        <select
                            value={statusFilter}
                            onChange={(event) =>
                                setStatusFilter(event.target.value)
                            }
                            aria-label={t.status}
                        >
                            <option value="all">{t.allStatus}</option>
                            <option value="available">{t.available}</option>
                            <option value="unavailable">{t.unavailable}</option>
                        </select>
                    </div>
                </div>

                {/* SERVICE LIST */}

                {loading ? (
                    <div className="ps-loading">
                        <div className="ps-loader" />
                        <p>{t.loading}</p>
                    </div>
                ) : error ? (
                    <div className="ps-error-state">
                        <AlertCircle size={38} />

                        <h3>{error}</h3>

                        <button
                            type="button"
                            className="ps-add-btn"
                            onClick={fetchServices}
                        >
                            <RefreshCw size={17} />
                            {t.retry}
                        </button>
                    </div>
                ) : filteredServices.length === 0 ? (
                    <div className="ps-empty-state">
                        <div className="ps-empty-icon">
                            <Wrench size={35} />
                        </div>

                        <h3>{t.noServices}</h3>

                        <p>
                            {services.length === 0
                                ? t.noServicesDesc
                                : t.searchEmpty
                            }
                        </p>

                        {services.length === 0 ? (
                            <button
                                type="button"
                                className="ps-add-btn"
                                onClick={openAddModal}
                            >
                                <Plus size={18} />
                                {t.addFirst}
                            </button>
                        ) : (
                            <button
                                type="button"
                                className="ps-clear-filter"
                                onClick={() => {
                                    setSearch("");
                                    setStatusFilter("all");
                                }}
                            >
                                {t.all}
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="ps-services-grid">
                        {filteredServices.map((service) => {
                            const isUpdating = updatingStatus.includes(service._id);

                            return (
                                <article
                                    className="ps-service-card"
                                    key={service._id}
                                >
                                    <div className="ps-card-top">
                                        <div className="ps-service-icon">
                                            <Wrench size={24} />
                                        </div>

                                        <span
                                            className={`ps-status-badge ${
                                                service.isAvailable
                                                    ? "ps-status-available"
                                                    : "ps-status-unavailable"
                                            }`}
                                        >
                                            <span />

                                            {service.isAvailable
                                                ? t.available
                                                : t.unavailable
                                            }
                                        </span>
                                    </div>

                                    <div className="ps-service-content">
                                        <span className="ps-category">
                                            <Tag size={13} />
                                            {service.category}
                                        </span>

                                        <h3>{service.serviceName}</h3>

                                        <p className="ps-description">
                                            {service.description || "-"}
                                        </p>

                                        <div className="ps-price-section">
                                            <span>{t.price}</span>

                                            <strong>
                                                {service.priceType === "quote"
                                                    ? t.quote
                                                    : formatPrice(service.basePrice)
                                                }
                                            </strong>

                                            <small>
                                                {getPriceLabel(service.priceType)}
                                            </small>
                                        </div>

                                        <div className="ps-vehicle-section">
                                            <div className="ps-detail-heading">
                                                <Car size={15} />
                                                <span>{t.vehicleTypes}</span>
                                            </div>

                                            {service.vehicleTypes?.length > 0 ? (
                                                <div className="ps-vehicle-tags">
                                                    {service.vehicleTypes.map((vehicle) => (
                                                        <span key={vehicle}>
                                                            {vehicle}
                                                        </span>
                                                    ))}
                                                </div>
                                            ) : (
                                                <small className="ps-no-vehicles">
                                                    {t.noVehicles}
                                                </small>
                                            )}
                                        </div>

                                        <div className="ps-created-date">
                                            {t.created}:{" "}
                                            {formatDate(service.createdAt, language)}
                                        </div>
                                    </div>

                                    <div className="ps-card-actions">
                                        <button
                                            type="button"
                                            className="ps-availability-btn"
                                            onClick={() => toggleAvailability(service)}
                                            disabled={isUpdating}
                                        >
                                            {isUpdating ? (
                                                <RefreshCw
                                                    size={15}
                                                    className="ps-spinning"
                                                />
                                            ) : (
                                                <Power size={16} />
                                            )}

                                            {isUpdating
                                                ? t.updating
                                                : service.isAvailable
                                                    ? t.unavailable
                                                    : t.available
                                            }
                                        </button>

                                        <button
                                            type="button"
                                            className="ps-edit-btn"
                                            onClick={() => openEditModal(service)}
                                            title={t.edit}
                                            aria-label={t.edit}
                                            disabled={isUpdating}
                                        >
                                            <Pencil size={17} />
                                        </button>

                                        <button
                                            type="button"
                                            className="ps-delete-btn"
                                            onClick={() => setDeleteTarget(service)}
                                            title={t.delete}
                                            aria-label={t.delete}
                                            disabled={isUpdating}
                                        >
                                            <Trash2 size={17} />
                                        </button>
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                )}

                {/* ADD / EDIT MODAL */}

                {showModal && (
                    <div
                        className="ps-modal-overlay"
                        onMouseDown={(event) => {
                            if (event.target === event.currentTarget) {
                                closeModal();
                            }
                        }}
                    >
                        <div
                            className="ps-modal"
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="ps-modal-title"
                        >
                            <div className="ps-modal-header">
                                <div className="ps-modal-title-icon">
                                    <Settings2 size={22} />
                                </div>

                                <div>
                                    <h2 id="ps-modal-title">
                                        {editingService ? t.edit : t.addService}
                                    </h2>

                                    <p>{t.serviceDetails}</p>
                                </div>

                                <button
                                    type="button"
                                    className="ps-modal-close"
                                    onClick={closeModal}
                                    aria-label={t.close}
                                    disabled={saving}
                                >
                                    <X size={21} />
                                </button>
                            </div>

                            <form onSubmit={handleSubmit}>
                                <div className="ps-modal-body">
                                    {formError && (
                                        <div className="ps-form-error">
                                            <AlertCircle size={17} />
                                            {formError}
                                        </div>
                                    )}

                                    {/* SERVICE NAME */}

                                    <div className="ps-form-group">
                                        <label>
                                            {t.serviceName} <span>*</span>
                                        </label>

                                        <input
                                            type="text"
                                            maxLength={100}
                                            value={form.serviceName}
                                            onChange={(event) =>
                                                updateForm(
                                                    "serviceName",
                                                    event.target.value
                                                )
                                            }
                                            placeholder={t.namePlaceholder}
                                            required
                                        />
                                    </div>

                                    {/* CATEGORY */}

                                    <div className="ps-form-group">
                                        <label>
                                            {t.category} <span>*</span>
                                        </label>

                                        <input
                                            type="text"
                                            maxLength={100}
                                            value={form.category}
                                            onChange={(event) =>
                                                updateForm(
                                                    "category",
                                                    event.target.value
                                                )
                                            }
                                            placeholder={t.categoryPlaceholder}
                                            required
                                        />
                                    </div>

                                    {/* DESCRIPTION */}

                                    <div className="ps-form-group">
                                        <label>{t.description}</label>

                                        <textarea
                                            rows={4}
                                            maxLength={1000}
                                            value={form.description}
                                            onChange={(event) =>
                                                updateForm(
                                                    "description",
                                                    event.target.value
                                                )
                                            }
                                            placeholder={t.descriptionPlaceholder}
                                        />

                                        <small>
                                            {form.description.length}/1000
                                        </small>
                                    </div>

                                    {/* PRICE AND PRICE TYPE */}

                                    <div className="ps-form-row">
                                        <div className="ps-form-group">
                                            <label>
                                                {t.basePrice}

                                                {form.priceType !== "quote" && (
                                                    <span> *</span>
                                                )}
                                            </label>

                                            <input
                                                type="number"
                                                min="0"
                                                max="100000000"
                                                step="0.01"
                                                value={form.basePrice}
                                                onChange={(event) =>
                                                    updateForm(
                                                        "basePrice",
                                                        event.target.value
                                                    )
                                                }
                                                placeholder={
                                                    form.priceType === "quote"
                                                        ? t.quote
                                                        : t.pricePlaceholder
                                                }
                                                required={form.priceType !== "quote"}
                                                disabled={form.priceType === "quote"}
                                            />
                                        </div>

                                        <div className="ps-form-group">
                                            <label>{t.priceType}</label>

                                            <select
                                                value={form.priceType}
                                                onChange={(event) =>
                                                    updateForm(
                                                        "priceType",
                                                        event.target.value
                                                    )
                                                }
                                            >
                                                <option value="fixed">
                                                    {t.fixed}
                                                </option>

                                                <option value="starting_from">
                                                    {t.starting_from}
                                                </option>

                                                <option value="quote">
                                                    {t.quote}
                                                </option>
                                            </select>
                                        </div>
                                    </div>

                                    {form.priceType === "quote" && (
                                        <div className="ps-quote-note">
                                            <AlertCircle size={16} />
                                            {t.quoteNote}
                                        </div>
                                    )}

                                    {/* VEHICLE TYPES */}

                                    <div className="ps-form-group">
                                        <label>{t.vehicleTypes}</label>

                                        <p className="ps-field-hint">
                                            {t.chooseVehicles}
                                        </p>

                                        <div className="ps-vehicle-options">
                                            {VEHICLE_OPTIONS.map((vehicle) => {
                                                const selected =
                                                    form.vehicleTypes.includes(vehicle);

                                                return (
                                                    <button
                                                        type="button"
                                                        key={vehicle}
                                                        className={
                                                            selected
                                                                ? "ps-vehicle-option selected"
                                                                : "ps-vehicle-option"
                                                        }
                                                        onClick={() =>
                                                            toggleVehicle(vehicle)
                                                        }
                                                    >
                                                        {selected
                                                            ? <Check size={15} />
                                                            : <Plus size={15} />
                                                        }

                                                        {vehicle}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </div>

                                {/* FORM FOOTER */}

                                <div className="ps-modal-footer">
                                    <button
                                        type="button"
                                        className="ps-cancel-btn"
                                        onClick={closeModal}
                                        disabled={saving}
                                    >
                                        {t.cancel}
                                    </button>

                                    <button
                                        type="submit"
                                        className="ps-add-btn"
                                        disabled={saving}
                                    >
                                        {saving ? (
                                            <>
                                                <RefreshCw
                                                    size={16}
                                                    className="ps-spinning"
                                                />
                                                {t.saving}
                                            </>
                                        ) : (
                                            <>
                                                <Check size={17} />
                                                {editingService
                                                    ? t.update
                                                    : t.save
                                                }
                                            </>
                                        )}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}

                {/* DELETE CONFIRMATION */}

                {deleteTarget && (
                    <div
                        className="ps-modal-overlay"
                        onMouseDown={(event) => {
                            if (
                                event.target === event.currentTarget &&
                                !deleting
                            ) {
                                setDeleteTarget(null);
                            }
                        }}
                    >
                        <div
                            className="ps-delete-modal"
                            role="alertdialog"
                            aria-modal="true"
                        >
                            <div className="ps-delete-icon">
                                <Trash2 size={27} />
                            </div>

                            <h2>{t.deleteTitle}</h2>

                            <p>{t.deleteDesc}</p>

                            <strong>{deleteTarget.serviceName}</strong>

                            <div className="ps-delete-actions">
                                <button
                                    type="button"
                                    className="ps-cancel-btn"
                                    onClick={() => setDeleteTarget(null)}
                                    disabled={deleting}
                                >
                                    {t.cancel}
                                </button>

                                <button
                                    type="button"
                                    className="ps-confirm-delete"
                                    onClick={handleDelete}
                                    disabled={deleting}
                                >
                                    <Trash2 size={16} />

                                    {deleting
                                        ? t.deleting
                                        : t.confirmDelete
                                    }
                                </button>
                            </div>
                        </div>
                    </div>
                )}

            </div>
        </DashboardLayout>
    );
}

export default ProviderServices;
