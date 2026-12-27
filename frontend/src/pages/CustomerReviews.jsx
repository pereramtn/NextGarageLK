
import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import {
    Star,
    MessageSquare,
    CalendarDays,
    UserRound,
    Send,
    CheckCircle2,
    AlertCircle,
    RefreshCw,
    LoaderCircle,
    ClipboardCheck
} from "lucide-react";

import DashboardLayout from "../components/dashboard/DashboardLayout";
import "./CustomerReviews.css";

const API_URL =
    import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const getToken = () =>
    localStorage.getItem("nextgarage_token") ||
    sessionStorage.getItem("nextgarage_token");

const getStoredAccount = () => {
    const account =
        localStorage.getItem("nextgarage_account") ||
        sessionStorage.getItem("nextgarage_account");

    try {
        return account ? JSON.parse(account) : {};
    } catch {
        return {};
    }
};

const getCustomerPhone = () => {
    const account = getStoredAccount();

    return (
        localStorage.getItem("nextgarage_customer_phone") ||
        sessionStorage.getItem("nextgarage_customer_phone") ||
        account.phone ||
        account.phoneNumber ||
        account.customerPhone ||
        ""
    );
};

const getLanguage = () =>
    localStorage.getItem("nextgarage_language") || "en";

const translations = {
    en: {
        title: "Add Review",
        subtitle: "Share your experience with the service provider.",
        completed: "Completed Bookings",
        noBookings: "No completed bookings available for review.",
        noBookingsSub: "Your completed services will appear here.",
        booking: "Booking",
        provider: "Service Provider",
        service: "Service",
        date: "Completed Date",
        rating: "Your Rating",
        comment: "Your Feedback",
        placeholder: "Tell us about your service experience...",
        submit: "Submit Review",
        submitting: "Submitting...",
        reviewed: "Reviewed",
        reviewNow: "Write a Review",
        selectRating: "Please select a star rating.",
        success: "Your review has been submitted successfully.",
        error: "Unable to submit your review.",
        loadError: "Unable to load your bookings.",
        retry: "Try Again",
        loading: "Loading your bookings...",
        stars: "stars",
        alreadyReviewed: "You have already reviewed this booking.",
        required: "Please select a rating before submitting.",
        login: "Please log in again.",
        reviews: "My Reviews",
        noComment: "No written feedback."
    },
    si: {
        title: "සමාලෝචනයක් එක් කරන්න",
        subtitle: "සේවා සපයන්නා සමඟ ඔබගේ අත්දැකීම බෙදාගන්න.",
        completed: "සම්පූර්ණ කළ වෙන් කිරීම්",
        noBookings: "සමාලෝචනය කළ හැකි සම්පූර්ණ කළ වෙන් කිරීම් නැත.",
        noBookingsSub: "ඔබ සම්පූර්ණ කළ සේවාවන් මෙහි පෙන්වනු ඇත.",
        booking: "වෙන් කිරීම",
        provider: "සේවා සපයන්නා",
        service: "සේවාව",
        date: "සම්පූර්ණ කළ දිනය",
        rating: "ඔබගේ ඇගයීම",
        comment: "ඔබගේ අදහස",
        placeholder: "ඔබගේ සේවා අත්දැකීම පිළිබඳ ලියන්න...",
        submit: "සමාලෝචනය යවන්න",
        submitting: "යවමින් පවතී...",
        reviewed: "සමාලෝචනය කර ඇත",
        reviewNow: "සමාලෝචනයක් ලියන්න",
        selectRating: "කරුණාකර තරු ඇගයීමක් තෝරන්න.",
        success: "ඔබගේ සමාලෝචනය සාර්ථකව යවන ලදී.",
        error: "සමාලෝචනය යැවීමට නොහැකි විය.",
        loadError: "වෙන් කිරීම් ලබාගැනීමට නොහැකි විය.",
        retry: "නැවත උත්සාහ කරන්න",
        loading: "වෙන් කිරීම් ලබාගනිමින්...",
        stars: "තරු",
        alreadyReviewed: "මෙම වෙන් කිරීම සඳහා ඔබ දැනටමත් සමාලෝචනයක් ලබා දී ඇත.",
        required: "යැවීමට පෙර තරු ඇගයීමක් තෝරන්න.",
        login: "කරුණාකර නැවත පිවිසෙන්න.",
        reviews: "මගේ සමාලෝචන",
        noComment: "ලිඛිත අදහසක් නැත."
    }
};

function StarRating({ value, onChange, disabled = false }) {
    return (
        <div className="customer-review-stars">
            {[1, 2, 3, 4, 5].map((star) => (
                <button
                    key={star}
                    type="button"
                    disabled={disabled}
                    className={`customer-review-star ${star <= value ? "active" : ""
                        }`}
                    onClick={() => onChange(star)}
                    aria-label={`${star} stars`}
                >
                    <Star
                        size={27}
                        fill={star <= value ? "currentColor" : "none"}
                    />
                </button>
            ))}
        </div>
    );
}

function CustomerReviews() {
    const language = getLanguage();
    const t = translations[language] || translations.en;

    const [bookings, setBookings] = useState([]);
    const [reviewedBookingIds, setReviewedBookingIds] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [submittingId, setSubmittingId] = useState(null);

    const [selectedBooking, setSelectedBooking] = useState(null);
    const [rating, setRating] = useState(0);
    const [comment, setComment] = useState("");

    const [message, setMessage] = useState("");
    const [messageType, setMessageType] = useState("");

    const fetchData = useCallback(async () => {
        const token = getToken();

        if (!token) {
            setLoadError(t.login);
            setLoading(false);
            return;
        }

        setLoading(true);
        setLoadError("");

        try {
            const customerPhone = getCustomerPhone();

            const headers = {
                Authorization: `Bearer ${token}`,
                "x-customer-phone": customerPhone
            };

            const [bookingResponse, reviewResponse] = await Promise.all([
                axios.get(
                    `${API_URL}/customer/bookings/my-bookings`,
                    { headers }
                ),

                axios.get(
                    `${API_URL}/customer/reviews/my`,
                    { headers }
                )
            ]);

            const bookingData =
                bookingResponse.data?.bookings ||
                bookingResponse.data?.data ||
                [];

            const reviewData =
                reviewResponse.data?.reviews || [];

            setBookings(Array.isArray(bookingData) ? bookingData : []);

            setReviewedBookingIds(
                reviewData
                    .map((review) => {
                        return (
                            review.booking?._id ||
                            review.booking ||
                            review.bookingId
                        );
                    })
                    .filter(Boolean)
                    .map(String)
            );

        } catch (error) {
            console.error("Customer reviews loading error:", error);
            setLoadError(
                error.response?.data?.message || t.loadError
            );
        } finally {
            setLoading(false);
        }
    }, [t.login, t.loadError]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const getBookingId = (booking) =>
        String(booking._id || booking.id || "");

    const getProviderName = (booking) =>
        booking.provider?.businessName ||
        booking.provider?.name ||
        booking.providerName ||
        "Service Provider";

    const getServiceName = (booking) =>
        booking.service?.name ||
        booking.service?.serviceName ||
        booking.serviceName ||
        "Vehicle Service";

    const isReviewed = (booking) =>
        reviewedBookingIds.includes(getBookingId(booking));

    const openReviewForm = (booking) => {
        setSelectedBooking(booking);
        setRating(0);
        setComment("");
        setMessage("");
        setMessageType("");
    };

    const closeReviewForm = () => {
        if (submittingId) return;

        setSelectedBooking(null);
        setRating(0);
        setComment("");
    };

    const submitReview = async (event) => {
        event.preventDefault();

        if (!selectedBooking) return;

        if (!rating) {
            setMessage(t.required);
            setMessageType("error");
            return;
        }

        const token = getToken();

        if (!token) {
            setMessage(t.login);
            setMessageType("error");
            return;
        }

        const bookingId = getBookingId(selectedBooking);

        setSubmittingId(bookingId);
        setMessage("");
        setMessageType("");

        try {
            await axios.post(
                `${API_URL}/customer/reviews`,
                {
                    bookingNumber: selectedBooking.bookingNumber,
                    rating,
                    comment: comment.trim()
                },
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "x-customer-phone": getCustomerPhone()
                    }
                }
            );

            setReviewedBookingIds((previous) => [
                ...previous,
                bookingId
            ]);

            setMessage(t.success);
            setMessageType("success");

            setSelectedBooking(null);
            setRating(0);
            setComment("");

        } catch (error) {
            console.error("Review submission error:", error);

            setMessage(
                error.response?.data?.message || t.error
            );
            setMessageType("error");

            if (error.response?.status === 409) {
                setReviewedBookingIds((previous) =>
                    previous.includes(bookingId)
                        ? previous
                        : [...previous, bookingId]
                );
            }
        } finally {
            setSubmittingId(null);
        }
    };

    const completedBookings = bookings.filter(
        (booking) => booking.status === "completed"
    );

    return (
        <DashboardLayout
            role="customer"
            pageTitle={t.title}
        >
            <div className="customer-reviews-page">

                <div className="customer-reviews-heading">
                    <div className="customer-reviews-heading-icon">
                        <Star size={28} />
                    </div>

                    <div>
                        <h1>{t.title}</h1>
                        <p>{t.subtitle}</p>
                    </div>
                </div>

                {message && (
                    <div className={`customer-review-alert ${messageType}`}>
                        {messageType === "success"
                            ? <CheckCircle2 size={19} />
                            : <AlertCircle size={19} />
                        }
                        <span>{message}</span>
                    </div>
                )}

                <div className="customer-review-section-title">
                    <h2>{t.completed}</h2>
                    <span>{completedBookings.length}</span>
                </div>

                {loading ? (
                    <div className="customer-review-state">
                        <LoaderCircle className="review-spin" size={35} />
                        <p>{t.loading}</p>
                    </div>
                ) : loadError ? (
                    <div className="customer-review-state error">
                        <AlertCircle size={35} />
                        <p>{loadError}</p>

                        <button onClick={fetchData}>
                            <RefreshCw size={16} />
                            {t.retry}
                        </button>
                    </div>
                ) : completedBookings.length === 0 ? (
                    <div className="customer-review-state">
                        <ClipboardCheck size={45} />
                        <h3>{t.noBookings}</h3>
                        <p>{t.noBookingsSub}</p>
                    </div>
                ) : (
                    <div className="customer-review-booking-grid">
                        {completedBookings.map((booking) => {
                            const reviewed = isReviewed(booking);
                            const bookingId = getBookingId(booking);

                            return (
                                <div
                                    className="customer-review-booking-card"
                                    key={bookingId}
                                >
                                    <div className="customer-review-card-top">
                                        <div className="customer-review-card-icon">
                                            <MessageSquare size={23} />
                                        </div>

                                        <span className={`review-status ${reviewed ? "reviewed" : "pending"}`}>
                                            {reviewed
                                                ? <CheckCircle2 size={14} />
                                                : <Star size={14} />
                                            }
                                            {reviewed ? t.reviewed : t.reviewNow}
                                        </span>
                                    </div>

                                    <h3>{getProviderName(booking)}</h3>

                                    <div className="customer-review-info">
                                        <p>
                                            <ClipboardCheck size={16} />
                                            <span>
                                                {t.booking}: {booking.bookingNumber || "-"}
                                            </span>
                                        </p>

                                        <p>
                                            <UserRound size={16} />
                                            <span>
                                                {t.service}: {getServiceName(booking)}
                                            </span>
                                        </p>

                                        <p>
                                            <CalendarDays size={16} />
                                            <span>
                                                {t.date}: {
                                                    booking.completedAt
                                                        ? new Date(booking.completedAt).toLocaleDateString(
                                                            language === "si" ? "si-LK" : "en-US"
                                                        )
                                                        : "-"
                                                }
                                            </span>
                                        </p>
                                    </div>

                                    {reviewed ? (
                                        <div className="customer-review-completed-note">
                                            <CheckCircle2 size={17} />
                                            {t.alreadyReviewed}
                                        </div>
                                    ) : (
                                        <button
                                            className="customer-review-open-btn"
                                            onClick={() => openReviewForm(booking)}
                                        >
                                            <Star size={17} />
                                            {t.reviewNow}
                                        </button>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}

                {selectedBooking && (
                    <div
                        className="customer-review-modal-overlay"
                        onMouseDown={(event) => {
                            if (event.target === event.currentTarget) {
                                closeReviewForm();
                            }
                        }}
                    >
                        <form
                            className="customer-review-modal"
                            onSubmit={submitReview}
                        >
                            <div className="customer-review-modal-header">
                                <div>
                                    <h2>{t.title}</h2>
                                    <p>{getProviderName(selectedBooking)}</p>
                                </div>

                                <button
                                    type="button"
                                    onClick={closeReviewForm}
                                    disabled={!!submittingId}
                                    aria-label="Close"
                                >
                                    ×
                                </button>
                            </div>

                            <div className="customer-review-rating-area">
                                <label>{t.rating}</label>

                                <StarRating
                                    value={rating}
                                    onChange={setRating}
                                    disabled={!!submittingId}
                                />

                                <span>
                                    {rating ? `${rating}/5 ${t.stars}` : t.selectRating}
                                </span>
                            </div>

                            <div className="customer-review-comment-area">
                                <label>{t.comment}</label>

                                <textarea
                                    value={comment}
                                    onChange={(event) =>
                                        setComment(event.target.value)
                                    }
                                    placeholder={t.placeholder}
                                    maxLength={1000}
                                    rows={5}
                                    disabled={!!submittingId}
                                />

                                <small>{comment.length}/1000</small>
                            </div>

                            {message && messageType === "error" && (
                                <div className="customer-review-alert error">
                                    <AlertCircle size={18} />
                                    {message}
                                </div>
                            )}

                            <button
                                type="submit"
                                className="customer-review-submit-btn"
                                disabled={!!submittingId}
                            >
                                {submittingId ? (
                                    <>
                                        <LoaderCircle className="review-spin" size={18} />
                                        {t.submitting}
                                    </>
                                ) : (
                                    <>
                                        <Send size={17} />
                                        {t.submit}
                                    </>
                                )}
                            </button>
                        </form>
                    </div>
                )}

            </div>
        </DashboardLayout>
    );
}

export default CustomerReviews;
