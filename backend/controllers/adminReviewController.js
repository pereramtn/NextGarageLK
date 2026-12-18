
const mongoose = require("mongoose");

const Review = require("../models/Review");
const Provider = require("../models/Provider");

// Recalculate provider rating
const updateProviderRating = async (providerId) => {
    const result = await Review.aggregate([
        {
            $match: {
                provider: new mongoose.Types.ObjectId(providerId),
                isVisible: true
            }
        },
        {
            $group: {
                _id: "$provider",
                averageRating: { $avg: "$rating" },
                totalReviews: { $sum: 1 }
            }
        }
    ]);

    const averageRating = result.length > 0
        ? Number(result[0].averageRating.toFixed(2))
        : 0;

    const totalReviews = result.length > 0
        ? result[0].totalReviews
        : 0;

    await Provider.findByIdAndUpdate(providerId, {
        $set: {
            averageRating,
            totalReviews
        }
    });
};


// Admin views all reviews
const getAllReviews = async (req, res) => {
    try {
        const reviews = await Review.find()
            .populate("provider", "name businessName")
            .populate("booking", "bookingNumber status")
            .sort({ createdAt: -1 })
            .limit(200);

        return res.status(200).json({
            success: true,
            count: reviews.length,
            reviews
        });

    } catch (error) {
        console.error("Get all reviews error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve reviews."
        });
    }
};


// Admin hides a review
const hideReview = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid review ID."
            });
        }

        const review = await Review.findById(id);

        if (!review) {
            return res.status(404).json({
                success: false,
                message: "Review not found."
            });
        }

        if (!review.isVisible) {
            return res.status(400).json({
                success: false,
                message: "Review is already hidden."
            });
        }

        review.isVisible = false;
        await review.save();

        await updateProviderRating(review.provider);

        return res.status(200).json({
            success: true,
            message: "Review hidden successfully.",
            review
        });

    } catch (error) {
        console.error("Hide review error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to hide review."
        });
    }
};


// Admin restores a hidden review
const restoreReview = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid review ID."
            });
        }

        const review = await Review.findById(id);

        if (!review) {
            return res.status(404).json({
                success: false,
                message: "Review not found."
            });
        }

        if (review.isVisible) {
            return res.status(400).json({
                success: false,
                message: "Review is already visible."
            });
        }

        review.isVisible = true;
        await review.save();

        await updateProviderRating(review.provider);

        return res.status(200).json({
            success: true,
            message: "Review restored successfully.",
            review
        });

    } catch (error) {
        console.error("Restore review error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to restore review."
        });
    }
};


module.exports = {
    getAllReviews,
    hideReview,
    restoreReview
};
