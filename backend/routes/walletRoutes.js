
const express = require("express");
const router = express.Router();

const {
    createTopUpRequest,
    getMyWallet,
    getProviderEarnings,
    getProviderMonthlyEarnings
} = require("../controllers/walletController");

const {
    protect,
    authorizeRoles
} = require("../middleware/authMiddleware");

router.use(protect, authorizeRoles("provider"));

router.get("/", getMyWallet);

router.get("/earnings", getProviderEarnings);

router.get("/earnings/monthly", getProviderMonthlyEarnings);

router.post("/top-up", createTopUpRequest);

module.exports = router;
