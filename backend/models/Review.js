
const mongoose = require("mongoose");

const reviewSchema = new mongoose.Schema(
    {
        booking: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Booking",
            required: true
            
        },

        provider: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Provider",
            required: true
        },

        customerPhone: {
            type: String,
            required: true,
            trim: true
        },

        customerName: {
            type: String,
            required: true,
            trim: true
        },

        rating: {
            type: Number,
            required: true,
            min: 1,
            max: 5,
            validate: {
                validator: Number.isInteger,
                message: "Rating must be a whole number between 1 and 5."
            }
        },

        comment: {
            type: String,
            trim: true,
            maxlength: 1000,
            default: ""
        },

        isVisible: {
            type: Boolean,
            default: true
        }
    },
    {
        timestamps: true
    }
);

// One review per booking
reviewSchema.index(
    { booking: 1 },
    { unique: true }
);

// Provider review listing
reviewSchema.index({
    provider: 1,
    isVisible: 1,
    createdAt: -1
});

module.exports = mongoose.model("Review", reviewSchema);
