/**
 * Netlify serverless function – Fourthwall Storefront API proxy
 *
 * Routes:
 *   GET /.netlify/functions/fourthwall?type=products          → all products
 *   GET /.netlify/functions/fourthwall?type=products&page=0&size=50
 *
 * Environment variables (set in Netlify dashboard):
 *   FOURTHWALL_API_KEY   – storefront token
 *   FOURTHWALL_STORE_ID  – store identifier (reserved for future use)
 *   FOURTHWALL_API_BASE  – optional base-URL override
 */

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

exports.handler = async (event) => {
  /* ── Pre-flight ── */
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers: CORS_HEADERS, body: "" };
  }

  /* ── Only GET allowed ── */
  if (event.httpMethod !== "GET") {
    return {
      statusCode: 405,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Method not allowed. Use GET." }),
    };
  }

  /* ── Read env ── */
  const API_KEY = process.env.FOURTHWALL_API_KEY;
  const API_BASE =
    process.env.FOURTHWALL_API_BASE || "https://storefront-api.fourthwall.com";

  if (!API_KEY) {
    console.error("FOURTHWALL_API_KEY is not set");
    return {
      statusCode: 500,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Server configuration error." }),
    };
  }

  /* ── Parse query ── */
  const params = event.queryStringParameters || {};
  const type = params.type;

  if (!type) {
    return {
      statusCode: 400,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      body: JSON.stringify({
        error: 'Missing required query parameter "type".',
        supported: ["products"],
      }),
    };
  }

  try {
    switch (type) {
      case "products": {
        const page = params.page || "0";
        const size = params.size || "50";

        const url = `${API_BASE}/v1/collections/all/products?storefront_token=${encodeURIComponent(API_KEY)}&page=${encodeURIComponent(page)}&size=${encodeURIComponent(size)}`;

        const response = await fetch(url);

        if (!response.ok) {
          const text = await response.text();
          console.error(
            `Fourthwall API error ${response.status}: ${text}`
          );
          return {
            statusCode: response.status,
            headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
            body: JSON.stringify({
              error: "Upstream API error.",
              status: response.status,
            }),
          };
        }

        const data = await response.json();

        return {
          statusCode: 200,
          headers: {
            ...CORS_HEADERS,
            "Content-Type": "application/json",
            "Cache-Control": "public, max-age=300",
          },
          body: JSON.stringify(data),
        };
      }

      default:
        return {
          statusCode: 400,
          headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
          body: JSON.stringify({
            error: `Unsupported type "${type}".`,
            supported: ["products"],
          }),
        };
    }
  } catch (err) {
    console.error("Fourthwall proxy error:", err);
    return {
      statusCode: 500,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Internal server error." }),
    };
  }
};
