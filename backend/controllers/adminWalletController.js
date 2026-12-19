
const mongoose = require("mongoose");

const WalletTopUp = require("../models/WalletTopUp");
const WalletTransaction = require("../models/WalletTransaction");
const Provider = require("../models/Provider");


// CONSTANTS
const MIN_TOPUP_AMOUNT = 100;
const MAX_TOPUP_AMOUNT = 10000000;


// SAFE ADMIN ID VALIDATION
const isValidAdminId = (adminId) => {
    return mongoose.isValidObjectId(adminId);
};


// ROUND MONEY
const roundMoney = (amount) => {
    return Math.round(
        (Number(amount) + Number.EPSILON) * 100
    ) / 100;
};


// GET ALL PENDING TOP-UP REQUESTS
const getPendingTopUps = async (req, res) => {
    try {
        if (!isValidAdminId(req.user?.id)) {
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


// APPROVE TOP-UP AND CREDIT PROVIDER WALLET
const approveTopUp = async (req, res) => {
    let session;

    try {
        const { id } = req.params;

        if (!isValidAdminId(req.user?.id)) {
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

            // 1. Find pending top-up request
            const topUp = await WalletTopUp.findOne({
                _id: id,
                status: "pending"
            }).session(session);

            if (!topUp) {
                throw new Error("TOPUP_NOT_PENDING");
            }

            // 2. Validate amount
            const amount = Number(topUp.amount);

            if (
                !Number.isFinite(amount) ||
                amount < MIN_TOPUP_AMOUNT ||
                amount > MAX_TOPUP_AMOUNT
            ) {
                throw new Error("INVALID_TOPUP_AMOUNT");
            }

            const roundedAmount = roundMoney(amount);

            // 3. Get provider wallet
            const provider = await Provider.findById(
                topUp.provider
            )
                .select(
                    "+walletBalance +totalWalletTopUps"
                )
                .session(session);

            if (!provider) {
                throw new Error("PROVIDER_NOT_FOUND");
            }

            const balanceBefore = Number(
                provider.walletBalance ?? 0
            );

            const totalTopUpsBefore = Number(
                provider.totalWalletTopUps ?? 0
            );

            if (
                !Number.isFinite(balanceBefore) ||
                !Number.isFinite(totalTopUpsBefore) ||
                balanceBefore < 0 ||
                totalTopUpsBefore < 0
            ) {
                throw new Error("INVALID_WALLET_BALANCE");
            }

            const balanceAfter = roundMoney(
                balanceBefore + roundedAmount
            );

            const totalTopUpsAfter = roundMoney(
                totalTopUpsBefore + roundedAmount
            );

            const now = new Date();

            // 4. Atomically update provider wallet.
            // Conditional balance matching protects against
            // unexpected concurrent wallet modifications.
            const updatedProvider = await Provider.findOneAndUpdate(
                {
                    _id: provider._id,
                    walletBalance: balanceBefore,
                    totalWalletTopUps: totalTopUpsBefore
                },
                {
                    $set: {
                        walletBalance: balanceAfter,
                        totalWalletTopUps: totalTopUpsAfter
                    }
                },
                {
                    new: true,
                    session,
                    runValidators: true
                }
            );

            if (!updatedProvider) {
                throw new Error("PROVIDER_WALLET_UPDATE_FAILED");
            }

            // 5. Mark top-up as approved.
            // Only pending requests can be approved.
            const updatedTopUp = await WalletTopUp.findOneAndUpdate(
                {
                    _id: topUp._id,
                    status: "pending",
                    walletTransaction: null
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

            // 6. Create wallet credit transaction.
            const transactions = await WalletTransaction.create(
                [
                    {
                        provider: provider._id,
                        booking: null,
                        type: "topup",
                        direction: "credit",
                        amount: roundedAmount,
                        balanceBefore,
                        balanceAfter,
                        idempotencyKey: `topup:${topUp._id}`,
                        description: "Admin-approved wallet top-up.",
                        createdBy: req.user.id
                    }
                ],
                {
                    session
                }
            );

            const transaction = transactions[0];

            // 7. Link wallet transaction to top-up.
            updatedTopUp.walletTransaction = transaction._id;

            await updatedTopUp.save({
                session
            });

            result = {
                requestId: updatedTopUp._id,
                providerId: provider._id,
                providerName: provider.name,
                creditedAmount: roundedAmount,
                previousBalance: balanceBefore,
                newBalance: balanceAfter,
                totalWalletTopUps: totalTopUpsAfter,
                transactionId: transaction._id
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

        if (
            error.message === "PROVIDER_WALLET_UPDATE_FAILED"
        ) {
            return res.status(409).json({
                success: false,
                message: "Wallet changed during approval. Please try again."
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


// REJECT TOP-UP REQUEST
const rejectTopUp = async (req, res) => {
    try {
        const { id } = req.params;
        const { adminNote } = req.body;

        if (!isValidAdminId(req.user?.id)) {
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
                status: "pending",
                walletTransaction: null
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
                "_id status adminNote reviewedBy reviewedAt createdAt"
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
