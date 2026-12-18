
const mongoose = require("mongoose");

const Booking = require("../models/Booking");
const Provider = require("../models/Provider");
const WalletTransaction = require("../models/WalletTransaction");
const SystemSetting = require("../models/SystemSetting");

// Complete booking and deduct commission atomically
const confirmBookingAndDeductCommission = async (
    bookingNumber,
    customerPhone
) => {
    const session = await mongoose.startSession();

    let result;

    try {
        await session.withTransaction(async () => {

            // Find booking belonging to the customer
            const booking = await Booking.findOne({
                bookingNumber: bookingNumber.trim().toUpperCase(),
                customerPhone: customerPhone.trim(),
                status: "awaiting_price_confirmation"
            }).session(session);

            if (!booking) {
                throw new Error(
                    "Booking not found or price is no longer awaiting confirmation."
                );
            }

            if (
                booking.finalPrice === null ||
                booking.finalPrice === undefined ||
                !Number.isFinite(booking.finalPrice)
            ) {
                throw new Error("Final service price is invalid.");
            }

            // Get global wallet settings
            const settings = await SystemSetting.findOneAndUpdate(
                { settingKey: "global" },
                {
                    $setOnInsert: {
                        commissionRate: 10,
                        minimumWalletBalance: 1000
                    }
                },
                {
                    new: true,
                    upsert: true,
                    setDefaultsOnInsert: true,
                    session
                }
            );

            // Find the provider
            const provider = await Provider.findById(
                booking.provider
            ).session(session);

            if (!provider) {
                throw new Error("Booking provider could not be found.");
            }

            // Calculate commission
            const commission = Math.round(
                (
                    booking.finalPrice *
                    settings.commissionRate / 100
                ) * 100
            ) / 100;

            const balanceBefore = Number(provider.walletBalance || 0);

            const balanceAfter = Math.round(
                (balanceBefore - commission) * 100
            ) / 100;

            // Update provider wallet
            provider.walletBalance = balanceAfter;

            provider.totalCommissionPaid =
                Number(provider.totalCommissionPaid || 0) + commission;

            // Automatically deactivate provider if below minimum
            if (balanceAfter < settings.minimumWalletBalance) {
                provider.isActive = false;
            }

            await provider.save({ session });

            // Create commission transaction
            await WalletTransaction.create(
                [
                    {
                        provider: provider._id,
                        booking: booking._id,
                        type: "commission",
                        direction: "debit",
                        amount: commission,
                        balanceBefore,
                        balanceAfter,
                        idempotencyKey: `commission-${booking._id}`,
                        description: `10% service commission for booking ${booking.bookingNumber}`
                    }
                ],
                { session }
            );

            // Complete the booking
            const now = new Date();

            booking.status = "completed";
            booking.priceConfirmedAt = now;
            booking.completedAt = now;

            await booking.save({ session });

            result = {
                bookingNumber: booking.bookingNumber,
                finalPrice: booking.finalPrice,
                commission,
                commissionRate: settings.commissionRate,
                walletBalance: balanceAfter,
                minimumWalletBalance: settings.minimumWalletBalance,
                providerDeactivated:
                    balanceAfter < settings.minimumWalletBalance,
                status: booking.status
            };
        });

        return result;

    } finally {
        await session.endSession();
    }
};

module.exports = {
    confirmBookingAndDeductCommission
};
