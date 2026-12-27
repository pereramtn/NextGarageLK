
const mongoose = require("mongoose");

const chatMessageSchema = new mongoose.Schema(
    {
        conversation: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "ChatConversation",
            required: true,
            index: true
        },

        sender: {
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
        },

        receiver: {
            role: {
                type: String,
                enum: ["admin", "customer", "provider"],
                required: true
            },

            id: {
                type: String,
                required: true,
                trim: true
            }
        },

        messageType: {
            type: String,
            enum: ["text", "image", "file"],
            default: "text"
        },

        message: {
            type: String,
            trim: true,
            maxlength: 5000,
            default: ""
        },

        attachment: {
            url: {
                type: String,
                default: null
            },

            fileName: {
                type: String,
                default: null
            },

            mimeType: {
                type: String,
                default: null
            },

            size: {
                type: Number,
                default: null
            }
        },

        isRead: {
            type: Boolean,
            default: false,
            index: true
        },

        readAt: {
            type: Date,
            default: null
        },

        isDeleted: {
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

chatMessageSchema.index({
    conversation: 1,
    createdAt: -1
});

chatMessageSchema.index({
    conversation: 1,
    "receiver.role": 1,
    "receiver.id": 1,
    isRead: 1
});

module.exports = mongoose.model(
    "ChatMessage",
    chatMessageSchema
);
