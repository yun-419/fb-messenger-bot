const express = require("express");
const axios = require("axios");
const app = express();

const PAGE_ACCESS_TOKEN = process.env.PAGE_ACCESS_TOKEN || "YOUR_TOKEN";
const VERIFY_TOKEN = process.env.VERIFY_TOKEN || "my_secret_token_123";
const PDF_URL = process.env.PDF_URL || "https://drive.google.com/file/d/YOUR_ID/view";

const TRIGGER_KEYWORDS = ["+1", "＋1", "1", "+1", "我要", "想要", "領取"];

const REPLY_MESSAGE = `嗨！感謝你的興趣 🎉\n\n這是我們的免費簡報，點擊下方連結即可查看：\n👉 ${process.env.PDF_URL || PDF_URL}\n\n如果有任何問題，歡迎隨時私訊我們！`;

app.use(express.json());

app.get("/webhook", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];
  if (mode === "subscribe" && token === VERIFY_TOKEN) {
    console.log("Webhook verified");
    res.status(200).send(challenge);
  } else {
    res.sendStatus(403);
  }
});

app.post("/webhook", (req, res) => {
  const body = req.body;
  if (body.object === "page") {
    body.entry.forEach((entry) => {
      if (entry.messaging) {
        entry.messaging.forEach((event) => {
          if (event.message && event.message.text) {
            const text = event.message.text.trim();
            const senderId = event.sender.id;
            const isTriggered = TRIGGER_KEYWORDS.some((kw) => text.includes(kw));
            if (isTriggered) {
              sendMessage(senderId, REPLY_MESSAGE);
            }
          }
        });
      }
      if (entry.changes) {
        entry.changes.forEach((change) => {
          if (change.field === "feed" && change.value.item === "comment") {
            const comment = change.value.message || "";
            const commenterId = change.value.from?.id;
            if (change.value.from?.id === change.value.post_id?.split("_")[0]) return;
            const isTriggered = TRIGGER_KEYWORDS.some((kw) => comment.includes(kw));
            if (isTriggered && commenterId) {
              replyToComment(change.value.comment_id, "已私訊給你囉！請查看 Messenger 💬");
              sendMessage(commenterId, REPLY_MESSAGE);
            }
          }
        });
      }
    });
    res.status(200).send("EVENT_RECEIVED");
  } else {
    res.sendStatus(404);
  }
});

async function sendMessage(recipientId, text) {
  try {
    await axios.post(`https://graph.facebook.com/v19.0/me/messages`, {
      recipient: { id: recipientId },
      message: { text: text },
      messaging_type: "RESPONSE",
    }, { params: { access_token: PAGE_ACCESS_TOKEN } });
    console.log("Message sent to " + recipientId);
  } catch (error) {
    console.error("Send failed:", error.response?.data || error.message);
  }
}

async function replyToComment(commentId, message) {
  try {
    await axios.post(`https://graph.facebook.com/v19.0/${commentId}/comments`,
      { message }, { params: { access_token: PAGE_ACCESS_TOKEN } });
  } catch (error) {
    console.error("Reply failed:", error.response?.data || error.message);
  }
}

app.get("/", (req, res) => { res.send("FB Messenger Bot is running!"); });

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => { console.log("Server started on port " + PORT); });
