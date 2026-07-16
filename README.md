# Sheenlac Dealer AI Assistant

An AI agent that handles routine dealer queries (order status, pricing, schemes)
over WhatsApp, and automatically escalates complaints or unclear requests to a
human agent dashboard.

## How it works

1. Dealer sends a WhatsApp message.
2. Claude reads it, and calls tools to look up real data (order status,
   pricing, schemes) instead of guessing.
3. If it's a complaint, dispute, or something Claude isn't confident about,
   it calls `escalate_to_human` - the conversation is flagged in the dashboard
   with full history, and a human takes over from there.
4. Otherwise, Claude replies directly to the dealer.

## Project structure

```
server.js            Express server: WhatsApp webhook, test endpoint, dashboard API
lib/claudeClient.js   Calls the Claude API, runs the tool-use loop, holds the system prompt
lib/tools.js          Tool schemas Claude can call + the dispatcher that runs them
lib/erp.js            MOCK data (orders, pricing, schemes) - replace with real ERP calls
lib/store.js          In-memory conversation store - replace with a real DB later
public/dashboard.html Human agent dashboard (view + reply to escalated chats)
```

## Setup

```bash
npm install
cp .env.example .env
# then edit .env and add your ANTHROPIC_API_KEY
npm start
```

Server runs at `http://localhost:3000`.

## Try it without WhatsApp (local testing)

```bash
curl -X POST http://localhost:3000/test-chat \
  -H "Content-Type: application/json" \
  -d '{"dealer_id": "D001", "message": "whats the status of ORD1001"}'
```

Try a complaint to see escalation kick in:

```bash
curl -X POST http://localhost:3000/test-chat \
  -H "Content-Type: application/json" \
  -d '{"dealer_id": "D001", "message": "the last delivery had damaged cans, I want a replacement"}'
```

Then open `http://localhost:3000/dashboard` - you'll see D001 marked as
needing a human, with the reason shown. Click it, type a reply, and send -
that resolves the escalation.

## Connecting real WhatsApp (Meta Cloud API)

1. Set up a WhatsApp Business app at https://developers.facebook.com and get
   your `WHATSAPP_TOKEN` and `WHATSAPP_PHONE_NUMBER_ID`.
2. Set your webhook URL (needs to be publicly reachable, e.g. via ngrok while
   testing) to `https://your-domain/webhook/whatsapp` with the verify token
   from your `.env`.
3. In `server.js`, inside the `/webhook/whatsapp` POST handler, add the actual
   send-message call (marked with a `TODO`) to `POST
   https://graph.facebook.com/v20.0/{WHATSAPP_PHONE_NUMBER_ID}/messages` so
   replies actually reach the dealer. Do the same in the dashboard reply route.

## Connecting your real ERP/CRM

Replace the function bodies in `lib/erp.js` with real API calls (or DB
queries) to your ERP/CRM. Keep the function signatures and return shapes
the same (`{ found: true/false, ... }`) so nothing else needs to change.

## Moving beyond a prototype

- Swap `lib/store.js`'s in-memory Map for Postgres/MongoDB so conversations
  survive a restart.
- Add authentication to the `/dashboard` and `/api/*` routes.
- Add a proper notification (email/SMS/Slack) when a conversation is escalated,
  instead of relying on someone watching the dashboard.
- Consider `claude-sonnet-5` instead of `claude-haiku-4-5` if you need
  stronger handling of ambiguous or multi-step dealer requests - swap via
  the `CLAUDE_MODEL` env var.
