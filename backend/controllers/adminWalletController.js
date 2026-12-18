
const mongoose = require("mongoose");

const WalletTopUp = require("../models/WalletTopUp");
const WalletTransaction = require("../models/WalletTransaction");
const Provider = require("../models/Provider");

// Get all pending top-up requests
const getPendingTopUps = async (req, res) => {
    try {
        const requests = await WalletTopUp.find({
            status: "pending"
        })
            .populate("provider", "name phone businessName walletBalance")
            .sort({ createdAt: 1 });

        return res.status(200).json({
            success: true,
            count: requests.length,
            requests
        });

    } catch (error) {
        console.error("Get pending top-ups error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve top-up requests."
        });
    }
};


// Approve a top-up and credit the provider wallet
const approveTopUp = async (req, res) => {
    let session;

    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid top-up request ID."
            });
        }

        session = await mongoose.startSession();

        let result = null;

        await session.withTransaction(async () => {

            // Find a request that is still pending
            const topUp = await WalletTopUp.findOne({
                _id: id,
                status: "pending"
            }).session(session);

            if (!topUp) {
                throw new Error("TOPUP_NOT_PENDING");
            }

            const provider = await Provider.findById(
                topUp.provider
            ).session(session);

            if (!provider) {
                throw new Error("PROVIDER_NOT_FOUND");
            }

            const balanceBefore = Number(provider.walletBalance || 0);

            const balanceAfter = Math.round(
                (balanceBefore + topUp.amount + Number.EPSILON) * 100
            ) / 100;

            const now = new Date();

            // Atomically change request status
            const updatedTopUp = await WalletTopUp.findOneAndUpdate(
                {
                    _id: topUp._id,
                    status: "pending"
                },
                {
                    $set: {
                        status: "approved",
                        reviewedBy: req.user.id,
                        reviewedAt: now
                    }
                },
                {
                    new: true,
                    session,
                    runValidators: true
                }
            );

            if (!updatedTopUp) {
                throw new Error("TOPUP_NOT_PENDING");
            }

            // Credit provider wallet
            const updatedProvider = await Provider.findByIdAndUpdate(
                provider._id,
                {
                    $inc: {
                        walletBalance: topUp.amount,
                        totalWalletTopUps: topUp.amount
                    }
                },
                {
                    new: true,
                    session,
                    runValidators: true
                }
            );

            if (!updatedProvider) {
                throw new Error("PROVIDER_UPDATE_FAILED");
            }

            // Create wallet transaction record
            const transaction = await WalletTransaction.create(
                [{
                    provider: provider._id,
                    booking: null,
                    type: "topup",
                    direction: "credit",
                    amount: topUp.amount,
                    balanceBefore,
                    balanceAfter,
                    idempotencyKey: `topup:${topUp._id}`,
                    description: `Approved wallet top-up. Reference: ${topUp.paymentReference}`,
                    createdBy: req.user.id
                }],
                { session }
            );

            // Link wallet transaction to top-up request
            updatedTopUp.walletTransaction = transaction[0]._id;
            await updatedTopUp.save({ session });

            result = {
                requestId: updatedTopUp._id,
                providerName: provider.name,
                creditedAmount: topUp.amount,
                previousBalance: balanceBefore,
                newBalance: balanceAfter
            };
        });

        return res.status(200).json({
            success: true,
            message: "Top-up approved and provider wallet credited successfully.",
            result
        });

    } catch (error) {
        console.error("Approve top-up error:", error);

        if (error.message === "TOPUP_NOT_PENDING") {
            return res.status(400).json({
                success: false,
                message: "Top-up request not found or already processed."
            });
        }

        if (error.message === "PROVIDER_NOT_FOUND") {
            return res.status(404).json({
                success: false,
                message: "Provider account not found."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to approve top-up request."
        });

    } finally {
        if (session) {
            await session.endSession();
        }
    }
};


// Reject a top-up request
const rejectTopUp = async (req, res) => {
    try {
        const { id } = req.params;
        const { adminNote } = req.body;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid top-up request ID."
            });
        }

        if (
            adminNote !== undefined &&
            (typeof adminNote !== "string" || adminNote.trim().length > 500)
        ) {
            return res.status(400).json({
                success: false,
                message: "Admin note must be a string of up to 500 characters."
            });
        }

        const topUp = await WalletTopUp.findOneAndUpdate(
            {
                _id: id,
                status: "pending"
            },
            {
                $set: {
                    status: "rejected",
                    adminNote: adminNote ? adminNote.trim() : "",
                    reviewedBy: req.user.id,
                    reviewedAt: new Date()
                }
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!topUp) {
            return res.status(400).json({
                success: false,
                message: "Top-up request not found or already processed."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Top-up request rejected successfully.",
            topUp
        });

    } catch (error) {
        console.error("Reject top-up error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to reject top-up request."
        });
    }
};


module.exports = {
    getPendingTopUps,
    approveTopUp,
    rejectTopUp
};
