// ---------------------------------------------------------------------------
// IN-MEMORY STORE (resets on server restart)
// Swap this for Postgres/Mongo/etc when moving beyond a proof-of-concept.
// ---------------------------------------------------------------------------

const conversations = new Map(); // dealer_id -> { messages: [], escalated: bool, reason: string }

function getConversation(dealer_id) {
  if (!conversations.has(dealer_id)) {
    conversations.set(dealer_id, { dealer_id, messages: [], escalated: false, reason: null, updated_at: Date.now() });
  }
  return conversations.get(dealer_id);
}

function addMessage(dealer_id, role, content) {
  const convo = getConversation(dealer_id);
  convo.messages.push({ role, content, ts: Date.now() });
  convo.updated_at = Date.now();
  return convo;
}

function markEscalated(dealer_id, reason) {
  const convo = getConversation(dealer_id);
  convo.escalated = true;
  convo.reason = reason;
  convo.updated_at = Date.now();
  return convo;
}

function resolveEscalation(dealer_id) {
  const convo = getConversation(dealer_id);
  convo.escalated = false;
  convo.reason = null;
  return convo;
}

function listConversations() {
  return Array.from(conversations.values()).sort((a, b) => b.updated_at - a.updated_at);
}

module.exports = { getConversation, addMessage, markEscalated, resolveEscalation, listConversations };
