require("dotenv").config();
const express = require("express");
const path = require("path");
const store = require("./lib/store");
const { handleDealerMessage } = require("./lib/claudeClient");

const app = express();
app.use(express.json());
app.use("/dashboard", express.static(path.join(__dirname, "public")));

const PORT = process.env.PORT || 3000;

// ---------------------------------------------------------------------------
// Core: process one incoming dealer message through the AI, update the store,
// and return the reply text (used by both the WhatsApp webhook and test route).
// ---------------------------------------------------------------------------
async function processDealerMessage(dealer_id, text) {
  const convo = store.getConversation(dealer_id);
  const priorMessages = convo.messages
    .filter((m) => m.role === "user" || m.role === "assistant")
    .map((m) => ({ role: m.role, content: m.content }));

  const { reply, escalationInfo } = await handleDealerMessage(dealer_id, text, priorMessages);

  store.addMessage(dealer_id, "user", text);
  store.addMessage(dealer_id, "assistant", reply);
  if (escalationInfo) store.markEscalated(dealer_id, escalationInfo.reason);

  return { reply, escalated: !!escalationInfo };
}

// ---------------------------------------------------------------------------
// WhatsApp Business Cloud API webhook (Meta). Verify handshake + inbound messages.
// See https://developers.facebook.com/docs/whatsapp/cloud-api/guides/set-up-webhooks
// ---------------------------------------------------------------------------
app.get("/webhook/whatsapp", (req, res) => {
  const { "hub.mode": mode, "hub.verify_token": token, "hub.challenge": challenge } = req.query;
  if (mode === "subscribe" && token === process.env.WHATSAPP_VERIFY_TOKEN) {
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
});

app.post("/webhook/whatsapp", async (req, res) => {
  try {
    const entry = req.body?.entry?.[0]?.changes?.[0]?.value;
    const message = entry?.messages?.[0];
    if (!message) return res.sendStatus(200); // e.g. delivery/read receipts - ignore

    const dealer_id = message.from; // WhatsApp phone number as dealer identifier
    const text = message.text?.body || "";

    const { reply } = await processDealerMessage(dealer_id, text);

    // TODO: send `reply` back via the WhatsApp Cloud API send-message endpoint:
    // POST https://graph.facebook.com/v20.0/{WHATSAPP_PHONE_NUMBER_ID}/messages
    console.log(`[WhatsApp -> ${dealer_id}]: ${reply}`);

    res.sendStatus(200);
  } catch (err) {
    console.error("Webhook error:", err);
    res.sendStatus(200); // always 200 to WhatsApp so it doesn't retry-storm
  }
});

// ---------------------------------------------------------------------------
// Local test endpoint - simulate a dealer message without WhatsApp wired up.
// POST { "dealer_id": "D001", "message": "what's the status of ORD1001" }
// ---------------------------------------------------------------------------
app.post("/test-chat", async (req, res) => {
  try {
    const { dealer_id, message } = req.body;
    if (!dealer_id || !message) return res.status(400).json({ error: "dealer_id and message are required" });
    const result = await processDealerMessage(dealer_id, message);
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// ---------------------------------------------------------------------------
// Human agent dashboard API
// ---------------------------------------------------------------------------
app.get("/api/conversations", (req, res) => res.json(store.listConversations()));

app.get("/api/conversations/:dealer_id", (req, res) => res.json(store.getConversation(req.params.dealer_id)));

app.post("/api/conversations/:dealer_id/reply", (req, res) => {
  const { message } = req.body;
  store.addMessage(req.params.dealer_id, "assistant", message);
  store.resolveEscalation(req.params.dealer_id);
  // TODO: actually send `message` to the dealer via the WhatsApp send-message API.
  res.json({ ok: true });
});

app.listen(PORT, () => console.log(`Sheenlac Dealer AI running on http://localhost:${PORT}  (dashboard: /dashboard)`));
