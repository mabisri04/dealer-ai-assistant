const erp = require("./erp");
const store = require("./store");

// Tool schemas sent to Claude. Claude decides when to call these based on
// the dealer's message - it never has to guess data, it looks it up.
const toolSchemas = [
  {
    name: "get_order_status",
    description: "Look up the status of a dealer's order by order ID.",
    input_schema: {
      type: "object",
      properties: { order_id: { type: "string", description: "e.g. ORD1001" } },
      required: ["order_id"]
    }
  },
  {
    name: "get_pricing",
    description: "Look up MRP and dealer price for a product by its product code.",
    input_schema: {
      type: "object",
      properties: { product_code: { type: "string", description: "e.g. WC20" } },
      required: ["product_code"]
    }
  },
  {
    name: "get_dealer_scheme",
    description: "Look up the active discount scheme for a dealer.",
    input_schema: {
      type: "object",
      properties: { dealer_id: { type: "string", description: "e.g. D001" } },
      required: ["dealer_id"]
    }
  },
  {
    name: "escalate_to_human",
    description: "Hand this conversation off to a human support agent. Use this for complaints, damage reports, wrong deliveries, billing disputes, credit/discount exception requests, or anything you are not confident about.",
    input_schema: {
      type: "object",
      properties: { reason: { type: "string", description: "Short reason for escalation, e.g. 'Dealer reports damaged goods'" } },
      required: ["reason"]
    }
  }
];

// Executes a tool call and returns the result Claude will see.
// Returns { result, escalated, reason } so the server knows whether to flag the conversation.
function runTool(dealer_id, name, input) {
  switch (name) {
    case "get_order_status":
      return { result: erp.getOrderStatus(input.order_id) };
    case "get_pricing":
      return { result: erp.getPricing(input.product_code) };
    case "get_dealer_scheme":
      return { result: erp.getDealerScheme(input.dealer_id) };
    case "escalate_to_human":
      store.markEscalated(dealer_id, input.reason);
      return { result: { status: "escalated", note: "A human agent has been notified and will follow up." }, escalated: true, reason: input.reason };
    default:
      return { result: { error: `Unknown tool ${name}` } };
  }
}

module.exports = { toolSchemas, runTool };
