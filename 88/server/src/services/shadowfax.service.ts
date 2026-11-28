
import http from "http";
import https from "https";

async function shadowfaxRequest(
  path: string,
  method = "GET",
  body?: unknown
) {
  // Check configuration when a Shadowfax endpoint is used so an optional
  // shipping integration cannot prevent the rest of the API from starting.
  const baseUrl = process.env.SHADOWFAX_BASE_URL;
  const apiToken = process.env.SHADOWFAX_API_TOKEN;

  if (!baseUrl || !apiToken) {
    throw new Error("Shadowfax service is not configured (set SHADOWFAX_BASE_URL and SHADOWFAX_API_TOKEN)");
  }

  const url = new URL(`${baseUrl}${path}`);
  const transport = url.protocol === "https:" ? https : http;
  const serializedBody = body === undefined ? undefined : JSON.stringify(body);

  return new Promise((resolve, reject) => {
    const request = transport.request(url, {
      method,
      headers: {
        Authorization: `Token ${apiToken}`,
        "Content-Type": "application/json",
        ...(serializedBody ? { "Content-Length": Buffer.byteLength(serializedBody) } : {}),
      },
    }, response => {
      let responseText = "";
      response.setEncoding("utf8");
      response.on("data", chunk => { responseText += chunk; });
      response.on("end", () => {
        let data: unknown = {};
        try { data = responseText ? JSON.parse(responseText) : {}; } catch { /* keep empty data */ }

        const statusCode = response.statusCode || 500;
        if (statusCode < 200 || statusCode >= 300) {
          reject(new Error(`Shadowfax API Error ${statusCode}: ${JSON.stringify(data)}`));
          return;
        }
        resolve(data);
      });
    });

    request.setTimeout(15000, () => request.destroy(new Error("Shadowfax API request timed out")));
    request.on("error", reject);
    request.end(serializedBody);
  });
}

// Check delivery or pickup serviceability
export const checkServiceability = (
  service: "seller_pickup" | "seller_delivery" | "customer_delivery" | "customer_pickup" | "warehouse_pickup" | "warehouse_return",
  pincode: string
) => {
  const params = new URLSearchParams({
    service,
    pincodes: pincode,
  });

  return shadowfaxRequest(
    `/v1/clients/serviceability/?${params}`
  );
};

// Get the prepaid delivery quote for the configured seller pickup pin and a
// customer's delivery pin. Shadowfax returns the pre-tax rate and GST separately.
export const getForwardRate = (destinationPincode: string, weightKg = 1) => {
  const originPincode = process.env.SHADOWFAX_ORIGIN_PINCODE;
  if (!originPincode || !/^\d{6}$/.test(originPincode)) {
    throw new Error("Shadowfax pickup pincode is not configured (set SHADOWFAX_ORIGIN_PINCODE)");
  }

  return shadowfaxRequest("/v1/clients/rate_calculator/", "POST", {
    origin_pincode: Number(originPincode),
    destination_pincode: Number(destinationPincode),
    service: "forward",
    weight: weightKg,
  });
};

// Create forward delivery order
export const createForwardOrder = (payload: unknown) =>
  shadowfaxRequest(
    "/v3/clients/orders/",
    "POST",
    payload
  );

// Track forward order
export const trackForwardOrder = (awb: string) =>
  shadowfaxRequest(
    `/v4/clients/orders/${encodeURIComponent(awb)}/track/`
  );

// Create reverse pickup order
export const createReverseOrder = (payload: unknown) =>
  shadowfaxRequest(
    "/v1/clients/pickup/orders/",
    "POST",
    payload
  );

// Track reverse pickup
export const trackReverseOrder = (awb: string) =>
  shadowfaxRequest(
    `/v4/clients/requests/${encodeURIComponent(awb)}`
  );
