
const express = require("express");
const router = express.Router();

const {
    searchNearbyProviders
} = require("../controllers/customerController");

// Public customer search - no login required
router.get("/providers/nearby", searchNearbyProviders);

module.exports = router;
