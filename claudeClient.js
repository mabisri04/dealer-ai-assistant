const { toolSchemas, runTool } = require("./tools");

const SYSTEM_PROMPT = `You are a dealer support assistant for Sheenlac Paints.
You help dealers with order status, pricing, and scheme queries over WhatsApp.

Rules:
- Always use the provided tools to fetch real data. Never guess prices, stock, or order status.
- If a dealer reports a complaint, damage, wrong delivery, or billing dispute, or asks for a
  discount/credit exception, call escalate_to_human immediately instead of trying to resolve it.
- If a tool returns found: false, tell the dealer clearly and ask for the correct ID - don't invent data.
- Keep replies short (2-4 sentences), friendly, and in the same language/style the dealer used
  (English, Tamil, or Tanglish mixed).
- Never promise discounts, credit extensions, or policy exceptions yourself - escalate those.`;

const API_URL = "https://api.anthropic.com/v1/messages";
const MODEL = process.env.CLAUDE_MODEL || "claude-haiku-4-5-20251001";

async function callClaude(messages) {
  const res = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01"
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 500,
      system: SYSTEM_PROMPT,
      tools: toolSchemas,
      messages
    })
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Claude API error ${res.status}: ${errText}`);
  }
  return res.json();
}

// Runs the full tool-use loop: send message -> if Claude wants a tool,
// run it locally, send the result back -> repeat until Claude gives a final text reply.
async function handleDealerMessage(dealer_id, userText, priorMessages) {
  const messages = [...priorMessages, { role: "user", content: userText }];
  let escalationInfo = null;

  for (let turn = 0; turn < 5; turn++) {
    const response = await callClaude(messages);

    if (response.stop_reason !== "tool_use") {
      const finalText = response.content
        .filter((b) => b.type === "text")
        .map((b) => b.text)
        .join("\n");
      return { reply: finalText, updatedMessages: [...messages, { role: "assistant", content: response.content }], escalationInfo };
    }

    // Claude wants to call one or more tools - execute them and feed results back.
    messages.push({ role: "assistant", content: response.content });
    const toolResults = [];
    for (const block of response.content) {
      if (block.type !== "tool_use") continue;
      const { result, escalated, reason } = runTool(dealer_id, block.name, block.input);
      if (escalated) escalationInfo = { reason };
      toolResults.push({ type: "tool_result", tool_use_id: block.id, content: JSON.stringify(result) });
    }
    messages.push({ role: "user", content: toolResults });
  }

  return { reply: "Sorry, I'm having trouble with that - connecting you to a support agent.", updatedMessages: messages, escalationInfo: escalationInfo || { reason: "Tool loop limit reached" } };
}

module.exports = { handleDealerMessage };
