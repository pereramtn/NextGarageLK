
const express = require("express");
const router = express.Router();

const {
    notifyPayHere
} = require("../controllers/payhereController");

// Public server-to-server callback.
// Do not add provider authentication to this route.
router.post("/notify", notifyPayHere);

module.exports = router;
