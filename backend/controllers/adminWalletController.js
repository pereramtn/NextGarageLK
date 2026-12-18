
const mongoose = require("mongoose");

const WalletTopUp = require("../models/WalletTopUp");
const WalletTransaction = require("../models/WalletTransaction");
const Provider = require("../models/Provider");


// SAFE ADMIN ID VALIDATION
const isValidAdminId = (adminId) => {
    return mongoose.isValidObjectId(adminId);
};


// GET ALL PENDING TOP-UP REQUESTS
const getPendingTopUps = async (req, res) => {
    try {
        if (!isValidAdminId(req.user.id)) {
            return res.status(401).json({
                success: false,
                message: "Invalid admin account."
            });
        }

        const requests = await WalletTopUp.find({
            status: "pending"
        })
            .select(
                "provider amount paymentMethod paymentReference receiptImage status adminNote createdAt"
            )
            .populate({
                path: "provider",
                select: "name phone businessName +walletBalance"
            })
            .sort({
                createdAt: 1,
                _id: 1
            })
            .lean();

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


// APPROVE A TOP-UP AND CREDIT PROVIDER WALLET
const approveTopUp = async (req, res) => {
    let session;

    try {
        const { id } = req.params;

        if (!isValidAdminId(req.user.id)) {
            return res.status(401).json({
                success: false,
                message: "Invalid admin account."
            });
        }

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid top-up request ID."
            });
        }

        session = await mongoose.startSession();

        let result = null;

        await session.withTransaction(async () => {

            // Find only a pending request
            const topUp = await WalletTopUp.findOne({
                _id: id,
                status: "pending"
            }).session(session);

            if (!topUp) {
                throw new Error("TOPUP_NOT_PENDING");
            }

            // Validate amount before wallet credit
            if (
                typeof topUp.amount !== "number" ||
                !Number.isFinite(topUp.amount) ||
                topUp.amount <= 0
            ) {
                throw new Error("INVALID_TOPUP_AMOUNT");
            }

            const provider = await Provider.findById(
                topUp.provider
            )
                .select("+walletBalance +totalWalletTopUps")
                .session(session);

            if (!provider) {
                throw new Error("PROVIDER_NOT_FOUND");
            }

            const balanceBefore = Number(
                provider.walletBalance || 0
            );

            const currentTotalTopUps = Number(
                provider.totalWalletTopUps || 0
            );

            if (
                !Number.isFinite(balanceBefore) ||
                !Number.isFinite(currentTotalTopUps)
            ) {
                throw new Error("INVALID_WALLET_BALANCE");
            }

            const balanceAfter = Math.round(
                (
                    balanceBefore +
                    topUp.amount +
                    Number.EPSILON
                ) * 100
            ) / 100;

            const totalTopUpsAfter = Math.round(
                (
                    currentTotalTopUps +
                    topUp.amount +
                    Number.EPSILON
                ) * 100
            ) / 100;

            const now = new Date();

            // Atomically mark request as approved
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

            // Credit wallet and update total top-ups
            const updatedProvider = await Provider.findOneAndUpdate(
                {
                    _id: provider._id
                },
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

            // Create a unique wallet transaction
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
                    description: "Admin-approved wallet top-up.",
                    createdBy: req.user.id
                }],
                {
                    session
                }
            );

            // Link transaction to top-up request
            updatedTopUp.walletTransaction =
                transaction[0]._id;

            await updatedTopUp.save({
                session
            });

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
            return res.status(409).json({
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

        if (
            error.message === "INVALID_TOPUP_AMOUNT" ||
            error.message === "INVALID_WALLET_BALANCE"
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid top-up or wallet balance information."
            });
        }

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "This top-up transaction has already been processed."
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


// REJECT A TOP-UP REQUEST
const rejectTopUp = async (req, res) => {
    try {
        const { id } = req.params;
        const { adminNote } = req.body;

        if (!isValidAdminId(req.user.id)) {
            return res.status(401).json({
                success: false,
                message: "Invalid admin account."
            });
        }

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid top-up request ID."
            });
        }

        if (
            adminNote !== undefined &&
            (
                typeof adminNote !== "string" ||
                adminNote.trim().length > 500
            )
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
                    adminNote: adminNote?.trim() || "",
                    reviewedBy: req.user.id,
                    reviewedAt: new Date()
                }
            },
            {
                new: true,
                runValidators: true
            }
        )
            .select(
                "_id status adminNote reviewedAt createdAt"
            )
            .lean();

        if (!topUp) {
            return res.status(409).json({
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
