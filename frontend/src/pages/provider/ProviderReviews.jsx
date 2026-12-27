
import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import {
    Star,
    MessageSquare,
    UserRound,
    CalendarDays,
    RefreshCw,
    AlertCircle,
    LoaderCircle,
    Award,
    Users,
    TrendingUp
} from "lucide-react";

import DashboardLayout from "../../components/dashboard/DashboardLayout";
import "./ProviderReviews.css";

const API_URL =
    import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const getToken = () =>
    localStorage.getItem("nextgarage_token") ||
    sessionStorage.getItem("nextgarage_token");

const language =
    localStorage.getItem("nextgarage_language") || "en";

const translations = {
    en: {
        title: "Customer Reviews",
        subtitle: "See what customers say about your services.",
        average: "Average Rating",
        total: "Total Reviews",
        feedback: "Customer Feedback",
        noReviews: "No reviews yet",
        noReviewsSub: "Customer feedback will appear here after they review completed bookings.",
        loading: "Loading reviews...",
        error: "Unable to load reviews.",
        retry: "Try Again",
        customer: "Customer",
        booking: "Booking",
        date: "Date",
        noComment: "No written feedback provided.",
        outOf: "out of 5",
        excellent: "Excellent",
        veryGood: "Very Good",
        good: "Good",
        fair: "Fair",
        poor: "Poor"
    },
    si: {
        title: "පාරිභෝගික සමාලෝචන",
        subtitle: "ඔබගේ සේවාවන් පිළිබඳ පාරිභෝගික අදහස් බලන්න.",
        average: "සාමාන්‍ය ඇගයීම",
        total: "මුළු සමාලෝචන",
        feedback: "පාරිභෝගික අදහස්",
        noReviews: "තවමත් සමාලෝචන නැත",
        noReviewsSub: "පාරිභෝගිකයන් සමාලෝචන ලබාදුන් පසු ඒවා මෙහි පෙන්වනු ඇත.",
        loading: "සමාලෝචන ලබාගනිමින්...",
        error: "සමාලෝචන ලබාගැනීමට නොහැකි විය.",
        retry: "නැවත උත්සාහ කරන්න",
        customer: "පාරිභෝගිකයා",
        booking: "වෙන් කිරීම",
        date: "දිනය",
        noComment: "ලිඛිත අදහසක් ලබා දී නැත.",
        outOf: "න් 5 කින්",
        excellent: "විශිෂ්ටයි",
        veryGood: "ඉතා හොඳයි",
        good: "හොඳයි",
        fair: "සාමාන්‍යයි",
        poor: "දුර්වලයි"
    }
};

function RatingStars({ rating, size = 18 }) {
    return (
        <div className="provider-review-stars">
            {[1, 2, 3, 4, 5].map((star) => (
                <Star
                    key={star}
                    size={size}
                    fill={star <= Math.round(Number(rating) || 0) ? "currentColor" : "none"}
                    className={
                        star <= Math.round(Number(rating) || 0)
                            ? "filled"
                            : "empty"
                    }
                />
            ))}
        </div>
    );
}

function ProviderReviews() {
    const t = translations[language] || translations.en;

    const [reviews, setReviews] = useState([]);
    const [provider, setProvider] = useState({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const fetchReviews = useCallback(async () => {
        const token = getToken();

        if (!token) {
            setError(t.error);
            setLoading(false);
            return;
        }

        setLoading(true);
        setError("");

        try {
            const response = await axios.get(
                `${API_URL}/provider/reviews`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const data = response.data || {};

            setProvider(
                data.provider ||
                data.data?.provider ||
                {}
            );

            const reviewList =
                data.reviews ||
                data.data?.reviews ||
                [];

            setReviews(Array.isArray(reviewList) ? reviewList : []);

        } catch (err) {
            console.error("Provider reviews error:", err);

            setError(
                err.response?.data?.message || t.error
            );
        } finally {
            setLoading(false);
        }
    }, [t.error]);

    useEffect(() => {
        fetchReviews();
    }, [fetchReviews]);

    const averageRating = Number(
        provider.averageRating ??
        provider.rating ??
        0
    );

    const totalReviews = Number(
        provider.totalReviews ??
        reviews.length
    );

    const getRatingLabel = (rating) => {
        if (rating >= 4.5) return t.excellent;
        if (rating >= 3.5) return t.veryGood;
        if (rating >= 2.5) return t.good;
        if (rating >= 1.5) return t.fair;
        return t.poor;
    };

    return (
        <DashboardLayout
            role="provider"
            pageTitle={t.title}
        >
            <div className="provider-reviews-page">

                <div className="provider-reviews-heading">
                    <div className="provider-reviews-heading-icon">
                        <Award size={29} />
                    </div>

                    <div>
                        <h1>{t.title}</h1>
                        <p>{t.subtitle}</p>
                    </div>

                    <button
                        className="provider-reviews-refresh"
                        onClick={fetchReviews}
                        disabled={loading}
                        title={t.retry}
                    >
                        <RefreshCw
                            size={18}
                            className={loading ? "review-spin" : ""}
                        />
                    </button>
                </div>

                {!loading && !error && (
                    <div className="provider-review-stats">

                        <div className="provider-review-stat-card rating-card">
                            <div className="provider-review-stat-icon">
                                <Star size={23} />
                            </div>

                            <div>
                                <p>{t.average}</p>
                                <h2>{averageRating.toFixed(1)}</h2>

                                <RatingStars
                                    rating={averageRating}
                                    size={15}
                                />

                                <small>
                                    {getRatingLabel(averageRating)}
                                </small>
                            </div>
                        </div>

                        <div className="provider-review-stat-card">
                            <div className="provider-review-stat-icon lime">
                                <Users size={23} />
                            </div>

                            <div>
                                <p>{t.total}</p>
                                <h2>{totalReviews}</h2>
                                <small>{t.feedback}</small>
                            </div>
                        </div>

                        <div className="provider-review-stat-card">
                            <div className="provider-review-stat-icon gold">
                                <TrendingUp size={23} />
                            </div>

                            <div>
                                <p>{t.feedback}</p>
                                <h2>{reviews.length}</h2>
                                <small>{t.total}</small>
                            </div>
                        </div>

                    </div>
                )}

                <div className="provider-review-list-heading">
                    <h2>
                        <MessageSquare size={21} />
                        {t.feedback}
                    </h2>

                    <span>{reviews.length}</span>
                </div>

                {loading ? (
                    <div className="provider-review-state">
                        <LoaderCircle
                            size={35}
                            className="review-spin"
                        />
                        <p>{t.loading}</p>
                    </div>
                ) : error ? (
                    <div className="provider-review-state error">
                        <AlertCircle size={36} />
                        <p>{error}</p>

                        <button onClick={fetchReviews}>
                            <RefreshCw size={16} />
                            {t.retry}
                        </button>
                    </div>
                ) : reviews.length === 0 ? (
                    <div className="provider-review-state">
                        <MessageSquare size={45} />
                        <h3>{t.noReviews}</h3>
                        <p>{t.noReviewsSub}</p>
                    </div>
                ) : (
                    <div className="provider-review-list">
                        {reviews.map((review) => (
                            <div
                                className="provider-review-card"
                                key={review._id}
                            >
                                <div className="provider-review-card-header">
                                    <div className="provider-review-customer">
                                        <div className="provider-review-avatar">
                                            <UserRound size={23} />
                                        </div>

                                        <div>
                                            <h3>
                                                {review.customerName || t.customer}
                                            </h3>

                                            <span>
                                                <CalendarDays size={14} />

                                                {review.createdAt
                                                    ? new Date(review.createdAt).toLocaleDateString(
                                                        language === "si" ? "si-LK" : "en-US",
                                                        {
                                                            year: "numeric",
                                                            month: "short",
                                                            day: "numeric"
                                                        }
                                                    )
                                                    : "-"
                                                }
                                            </span>
                                        </div>
                                    </div>

                                    <div className="provider-review-rating">
                                        <RatingStars rating={review.rating} />
                                        <strong>
                                            {Number(review.rating || 0).toFixed(1)}
                                        </strong>
                                    </div>
                                </div>

                                {review.booking?.bookingNumber && (
                                    <div className="provider-review-booking">
                                        {t.booking}: {review.booking.bookingNumber}
                                    </div>
                                )}

                                <div className="provider-review-comment">
                                    <MessageSquare size={17} />
                                    <p>
                                        {review.comment?.trim() || t.noComment}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

            </div>
        </DashboardLayout>
    );
}

export default ProviderReviews;
