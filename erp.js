// ---------------------------------------------------------------------------
// MOCK DATA LAYER
// In production, replace the bodies of these functions with real calls to
// your ERP/CRM (SAP, Tally, Zoho, custom REST API, SQL DB, etc).
// Keep the function signatures the same so the rest of the app doesn't change.
// ---------------------------------------------------------------------------

const orders = {
  "ORD1001": { dealer_id: "D001", status: "Dispatched", product: "Sheenlac Weathercoat 20L", eta: "2 days", tracking: "TRK-88213" },
  "ORD1002": { dealer_id: "D002", status: "In production", product: "Sheenlac Emulsion 10L", eta: "5 days", tracking: null },
  "ORD1003": { dealer_id: "D001", status: "Delivered", product: "Sheenlac Primer 4L", eta: "Delivered on 10 Jul", tracking: "TRK-88190" }
};

const pricing = {
  "WC20": { name: "Sheenlac Weathercoat 20L", mrp: 8500, dealer_price: 6800 },
  "EM10": { name: "Sheenlac Emulsion 10L", mrp: 3200, dealer_price: 2560 },
  "PR4": { name: "Sheenlac Primer 4L", mrp: 950, dealer_price: 760 }
};

const schemes = {
  "D001": { scheme: "Monsoon Bonanza", discount: "5% extra on Weathercoat range", valid_till: "31 Aug 2026" },
  "D002": { scheme: "Volume Slab Q3", discount: "3% extra above 500L purchase", valid_till: "30 Sep 2026" }
};

function getOrderStatus(order_id) {
  const order = orders[order_id];
  if (!order) return { found: false, message: `No order found with ID ${order_id}` };
  return { found: true, ...order };
}

function getPricing(product_code) {
  const item = pricing[product_code.toUpperCase()];
  if (!item) return { found: false, message: `No pricing found for product code ${product_code}` };
  return { found: true, ...item };
}

function getDealerScheme(dealer_id) {
  const scheme = schemes[dealer_id];
  if (!scheme) return { found: false, message: `No active scheme found for dealer ${dealer_id}` };
  return { found: true, ...scheme };
}

module.exports = { getOrderStatus, getPricing, getDealerScheme };
