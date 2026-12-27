
const mongoose = require("mongoose");

const chatConversationSchema = new mongoose.Schema(
    {
        participants: {
            type: [
                {
                    role: {
                        type: String,
                        enum: ["admin", "customer", "provider"],
                        required: true
                    },

                    id: {
                        type: String,
                        required: true,
                        trim: true
                    },

                    name: {
                        type: String,
                        required: true,
                        trim: true
                    }
                }
            ],

            validate: {
                validator: function (participants) {
                    if (!Array.isArray(participants) || participants.length !== 2) {
                        return false;
                    }

                    const admin = participants.filter(
                        participant => participant.role === "admin"
                    );

                    const other = participants.filter(
                        participant =>
                            participant.role === "customer" ||
                            participant.role === "provider"
                    );

                    return admin.length === 1 && other.length === 1;
                },

                message: "A conversation must contain one admin and one customer or provider."
            }
        },

        conversationType: {
            type: String,
            enum: ["customer_admin", "provider_admin"],
            required: true
        },

        // Unique key for one admin + one customer/provider pair.
        participantKey: {
            type: String,
            required: true,
            unique: true,
            index: true
        },

        lastMessage: {
            type: String,
            default: "",
            trim: true,
            maxlength: 5000
        },

        lastMessageAt: {
            type: Date,
            default: Date.now,
            index: true
        },

        unreadCounts: {
            admin: {
                type: Number,
                default: 0,
                min: 0
            },

            customer: {
                type: Number,
                default: 0,
                min: 0
            },

            provider: {
                type: Number,
                default: 0,
                min: 0
            }
        },

        isClosed: {
            type: Boolean,
            default: false
        }
    },
    {
        timestamps: true
    }
);

// =====================================
// INDEXES
// =====================================

chatConversationSchema.index({
    "participants.role": 1,
    "participants.id": 1,
    lastMessageAt: -1
});

chatConversationSchema.index({
    conversationType: 1,
    lastMessageAt: -1
});

// =====================================
// VALIDATE CONVERSATION TYPE
// =====================================

chatConversationSchema.pre("validate", function () {

    const otherParticipant = this.participants?.find(
        participant => participant.role !== "admin"
    );

    if (!otherParticipant) {
        this.invalidate(
            "participants",
            "A customer or provider participant is required."
        );

        return;
    }

    const expectedType =
        otherParticipant.role === "customer"
            ? "customer_admin"
            : "provider_admin";

    if (this.conversationType !== expectedType) {
        this.invalidate(
            "conversationType",
            "Conversation type does not match its participant role."
        );
    }
});

module.exports = mongoose.model(
    "ChatConversation",
    chatConversationSchema
);
