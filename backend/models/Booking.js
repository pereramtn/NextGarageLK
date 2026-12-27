
const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema(
  {
    bookingNumber: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },

    idempotencyKey: {
      type: String,
      trim: true,
      default: undefined,
    },

    // Secure guest booking access
    guestAccessTokenHash: {
      type: String,
      default: undefined,
      select: false,
    },

    provider: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Provider",
      required: true,
    },

    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
      default: null,
    },

    customerName: {
      type: String,
      required: true,
      trim: true,
    },

    customerPhone: {
      type: String,
      required: true,
      trim: true,
    },

    vehicleType: {
      type: String,
      required: true,
      trim: true,
    },

    vehicleNumber: {
      type: String,
      trim: true,
      default: "",
    },

    issueDescription: {
      type: String,
      required: true,
      trim: true,
    },

    customerLocation: {
      type: {
        type: String,
        enum: ["Point"],
        default: "Point",
      },
      coordinates: {
        type: [Number],
        required: true,
      },
    },

    locationAddress: {
      type: String,
      trim: true,
      default: "",
    },

    // Booking lifecycle
    status: {
      type: String,
      enum: [
        "pending",
        "accepted",
        "rejected",
        "in_progress",
        "awaiting_price_confirmation",
        "price_disputed",
        "completed",
        "cancelled",
      ],
      default: "pending",
    },

    providerResponseAt: {
      type: Date,
      default: null,
    },

    rejectionReason: {
      type: String,
      default: "",
    },

    // Assigned employee
    assignedEmployee: {
      name: {
        type: String,
        trim: true,
        maxlength: 100,
        default: "",
      },

      contactNumber: {
        type: String,
        trim: true,
        maxlength: 20,
        default: "",
      },

      assignedAt: {
        type: Date,
        default: null,
      },
    },

    // Live employee tracking
    employeeTracking: {
      location: {
        type: {
          type: String,
          enum: ["Point"],
          default: "Point",
        },

        coordinates: {
          type: [Number],
          default: undefined,
        },
      },

      isActive: {
        type: Boolean,
        default: false,
      },

      startedAt: {
        type: Date,
        default: null,
      },

      lastUpdatedAt: {
        type: Date,
        default: null,
      },

      stoppedAt: {
        type: Date,
        default: null,
      },
    },

    // Job progress
    jobStage: {
      type: String,
      enum: [
        "not_started",
        "travelling",
        "arrived",
        "working",
        "finished",
      ],
      default: "not_started",
    },

    serviceStartedAt: {
      type: Date,
      default: null,
    },

    arrivedAt: {
      type: Date,
      default: null,
    },

    serviceFinishedAt: {
      type: Date,
      default: null,
    },

    // Customer cancellation
    cancellationReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },

    cancelledAt: {
      type: Date,
      default: null,
    },

    // Travel fee calculation
    billing: {
      distanceKm: {
        type: Number,
        min: 0,
        default: null,
      },

      ratePerKm: {
        type: Number,
        min: 0,
        default: null,
      },

      travelFee: {
        type: Number,
        min: 0,
        default: null,
      },

      garageFee: {
        type: Number,
        min: 0,
        default: null,
      },

      discount: {
        type: Number,
        min: 0,
        default: 0,
      },

      subtotal: {
        type: Number,
        min: 0,
        default: null,
      },

      total: {
        type: Number,
        min: 0,
        default: null,
      },

      billImageUrl: {
        type: String,
        trim: true,
        default: "",
      },

      paymentMethod: {
        type: String,
        enum: [
          "",
          "cash",
          "bank_transfer",
          "card",
          "other",
        ],
        default: "",
      },

      paymentMethodOther: {
        type: String,
        trim: true,
        maxlength: 100,
        default: "",
      },
    },

    // Final price
    finalPrice: {
      type: Number,
      min: 0,
      default: null,
    },

    priceSubmittedAt: {
      type: Date,
      default: null,
    },

    // Customer price confirmation
    priceConfirmedAt: {
      type: Date,
      default: null,
    },

    priceDisputedAt: {
      type: Date,
      default: null,
    },

    priceDisputeReason: {
      type: String,
      trim: true,
      default: "",
    },

    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// =====================================
// INDEXES
// =====================================

bookingSchema.index({
  provider: 1,
  bookingNumber: 1,
});

bookingSchema.index({
  provider: 1,
  customerName: 1,
});

bookingSchema.index({
  provider: 1,
  vehicleType: 1,
  createdAt: -1,
});

bookingSchema.index(
  { idempotencyKey: 1 },
  { unique: true, sparse: true }
);

// Guest token hash index
bookingSchema.index(
  { guestAccessTokenHash: 1 },
  {
    unique: true,
    sparse: true,
  }
);

// =====================================
// EXPORT MODEL
// =====================================

module.exports = mongoose.model("Booking", bookingSchema);
