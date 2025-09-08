const express = require("express");
const { verifyToken } = require("../../middlewares/jwtToken");
const { sendMsg, msgHistory, msgList, unreadMsgCount } = require("../../controllers/chat/chat");
const upload = require("../../middlewares/upload");
const router = express.Router();


router.post("/send-message",  upload.array("file"), verifyToken,sendMsg)
router.get("/message-history/:sender",verifyToken,msgHistory)
router.get("/message-list",verifyToken,msgList)
router.get("/unread-msg-count",verifyToken,unreadMsgCount)


module.exports = router