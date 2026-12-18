
const express = require("express");
const router = express.Router();

const {
    createTopUpRequest,
    getMyWallet
} = require("../controllers/walletController");

const {
    protect,
    authorizeRoles
} = require("../middleware/authMiddleware");

router.use(protect, authorizeRoles("provider"));

router.get("/", getMyWallet);

router.post("/top-up", createTopUpRequest);

module.exports = router;
