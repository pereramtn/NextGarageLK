
const mongoose = require("mongoose");

const serviceSchema = new mongoose.Schema(
    {
        provider: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Provider",
            required: true
        },

        serviceName: {
            type: String,
            required: true,
            trim: true
        },

        category: {
            type: String,
            required: true,
            trim: true
        },

        description: {
            type: String,
            trim: true,
            default: ""
        },

        basePrice: {
            type: Number,
            required: true,
            min: 0
        },

        priceType: {
            type: String,
            enum: ["fixed", "starting_from", "quote"],
            default: "fixed"
        },

        vehicleTypes: [{
            type: String,
            trim: true
        }],

        isAvailable: {
            type: Boolean,
            default: true
        }
    },
    {
        timestamps: true
    }
);

// Efficiently retrieve services belonging to a provider
serviceSchema.index({ provider: 1, isAvailable: 1 });

module.exports = mongoose.model("Service", serviceSchema);
