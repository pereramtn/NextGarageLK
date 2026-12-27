
const mongoose = require("mongoose");

const Review = require("../models/Review");
const Booking = require("../models/Booking");
const Provider = require("../models/Provider");


// SUBMIT CUSTOMER REVIEW

const createReview = async (req, res) => {
    try {
        const {
    bookingNumber,
    rating,
    comment
} = req.body;

const customerPhone = req.customer?.phone;

if (
    typeof customerPhone !== "string" ||
    !customerPhone.trim()
) {
    return res.status(401).json({
        success: false,
        message: "Customer details are required."
    });
}

if (
    typeof bookingNumber !== "string" ||
    !bookingNumber.trim() ||
    bookingNumber.trim().length > 50
) {
    return res.status(400).json({
        success: false,
        message: "Please provide a valid booking number."
    });
}

const normalizedBookingNumber =
    bookingNumber.trim().toUpperCase();

const normalizedPhone = customerPhone.trim();

        // Validate rating
        if (
            !Number.isInteger(rating) ||
            rating < 1 ||
            rating > 5
        ) {
            return res.status(400).json({
                success: false,
                message: "Rating must be a whole number between 1 and 5."
            });
        }

        // Validate comment
        if (
            comment !== undefined &&
            typeof comment !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid review comment."
            });
        }

        const reviewComment = comment ? comment.trim() : "";

        if (reviewComment.length > 1000) {
            return res.status(400).json({
                success: false,
                message: "Review cannot exceed 1000 characters."
            });
        }

        // Find booking belonging to authenticated customer
        const booking = await Booking.findOne({
    bookingNumber: normalizedBookingNumber,
    customerPhone: normalizedPhone,
    status: "completed"
});

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "Completed booking not found."
            });
        }

        // Check whether booking already has a review
        const existingReview = await Review.findOne({
            booking: booking._id
        });

        if (existingReview) {
            return res.status(409).json({
                success: false,
                message: "You have already reviewed this booking."
            });
        }

        // Find provider
        const provider = await Provider.findById(
            booking.provider
        );

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider not found."
            });
        }

        // Create review
        const review = await Review.create({
    booking: booking._id,
    provider: provider._id,
    customerPhone: normalizedPhone,
    customerName: booking.customerName,
    rating,
    comment: reviewComment
});

        // Recalculate provider rating from visible reviews
        const ratingSummary = await Review.aggregate([
            {
                $match: {
                    provider: provider._id,
                    isVisible: true
                }
            },
            {
                $group: {
                    _id: null,
                    averageRating: {
                        $avg: "$rating"
                    },
                    totalReviews: {
                        $sum: 1
                    }
                }
            }
        ]);

        const averageRating = ratingSummary.length
            ? Math.round(ratingSummary[0].averageRating * 100) / 100
            : 0;

        const totalReviews = ratingSummary.length
            ? ratingSummary[0].totalReviews
            : 0;

        // Update provider rating summary
        await Provider.findByIdAndUpdate(
            provider._id,
            {
                $set: {
                    averageRating,
                    totalReviews
                }
            },
            {
                runValidators: true
            }
        );

        return res.status(201).json({
            success: true,
            message: "Your review has been submitted successfully.",
            review: {
                id: review._id,
                bookingNumber: booking.bookingNumber,
                rating: review.rating,
                comment: review.comment,
                createdAt: review.createdAt
            },
            providerRating: {
                averageRating,
                totalReviews
            }
        });

    } catch (error) {
        console.error("Create review error:", error);

        // Duplicate booking review protection
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "A review already exists for this booking."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to submit review."
        });
    }
};


// GET PROVIDER REVIEWS (PUBLIC)

const getProviderReviews = async (req, res) => {
    try {
        const { providerId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(providerId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid provider ID."
            });
        }

        const provider = await Provider.findById(providerId)
            .select("businessName averageRating totalReviews");

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider not found."
            });
        }

        const reviews = await Review.find({
            provider: providerId,
            isVisible: true
        })
            .select("customerName rating comment createdAt")
            .sort({ createdAt: -1 })
            .limit(50);

        return res.status(200).json({
            success: true,
            provider: {
                id: provider._id,
                businessName: provider.businessName,
                averageRating: provider.averageRating,
                totalReviews: provider.totalReviews
            },
            count: reviews.length,
            reviews
        });

    } catch (error) {
        console.error("Get provider reviews error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve provider reviews."
        });
    }
};

// ========================================
// GET LOGGED-IN PROVIDER REVIEWS
// ========================================

const getMyProviderReviews = async (req, res) => {
    try {
        console.log("Provider review auth:", {
            id: req.user?.id,
            role: req.user?.role
        });

        const providerId = req.user?.id;

        if (
            !providerId ||
            !mongoose.Types.ObjectId.isValid(providerId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid provider ID.",
                debug: {
                    id: providerId || null,
                    role: req.user?.role || null
                }
            });
        }

        if (req.user.role !== "provider") {
            return res.status(403).json({
                success: false,
                message: "Provider access required."
            });
        }

        const provider = await Provider.findById(providerId)
            .select("businessName averageRating totalReviews");

        if (!provider) {
            return res.status(404).json({
                success: false,
                message: "Provider account not found."
            });
        }

        const reviews = await Review.find({
            provider: provider._id,
            isVisible: true
        })
            .select("customerName rating comment createdAt booking")
            .populate("booking", "bookingNumber")
            .sort({ createdAt: -1 })
            .limit(100);

        return res.status(200).json({
            success: true,
            provider: {
                id: provider._id,
                businessName: provider.businessName,
                averageRating: provider.averageRating,
                totalReviews: provider.totalReviews
            },
            count: reviews.length,
            reviews
        });

    } catch (error) {
        console.error("Get my provider reviews error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve your reviews."
        });
    }
};

// ========================================
// GET CUSTOMER'S OWN REVIEWS
// ========================================

const getMyCustomerReviews = async (req, res) => {
    try {
        const customerPhone = req.customer?.phone;

        if (!customerPhone) {
            return res.status(401).json({
                success: false,
                message: "Customer authentication required."
            });
        }

        const reviews = await Review.find({ customerPhone })
            .populate({
                path: "booking",
                select: "bookingNumber status completedAt"
            })
            .populate({
                path: "provider",
                select: "businessName averageRating totalReviews"
            })
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            total: reviews.length,
            reviews
        });

    } catch (error) {
        console.error("Get customer reviews error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to load your reviews."
        });
    }
};

module.exports = {
    createReview,
    getProviderReviews,
    getMyProviderReviews,
    getMyCustomerReviews
};
