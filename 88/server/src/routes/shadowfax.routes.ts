
import { Router } from "express";
import crypto from "crypto";
import mongoose from "mongoose";
import { Order } from "../models/Order";
import { authenticate, isAdmin } from "../middleware/auth";

import {
  checkServiceability,
  createForwardOrder,
  trackForwardOrder,
  createReverseOrder,
  trackReverseOrder,
  getForwardRate,
} from "../services/shadowfax.service";

const router = Router();

const safeSecretMatch = (provided: string, expected: string): boolean => {
  const providedBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(expected);
  return providedBuffer.length === expectedBuffer.length && crypto.timingSafeEqual(providedBuffer, expectedBuffer);
};

// Shadowfax callback payload fields are configured per account, so accept the
// documented forward-order names plus common account-specific aliases.
router.post("/webhook", async (req, res) => {
  const expectedSecret = process.env.SHADOWFAX_WEBHOOK_SECRET;
  if (!expectedSecret) {
    return res.status(503).json({ success: false, message: "Shadowfax webhook secret is not configured" });
  }
  const authorization = req.get("authorization") || "";
  const providedSecret = req.get("x-shadowfax-secret") || authorization.replace(/^Bearer\s+/i, "");
  if (!providedSecret || !safeSecretMatch(providedSecret, expectedSecret)) {
    return res.status(401).json({ success: false, message: "Invalid webhook credentials" });
  }

  const payload = req.body?.data && typeof req.body.data === "object" ? req.body.data : req.body;
  const firstString = (...values: unknown[]): string => {
    const value = values.find(item => typeof item === "string" || typeof item === "number");
    return value === undefined ? "" : String(value).trim();
  };
  const awb = firstString(payload?.awb_number, payload?.awb, payload?.tracking_id, payload?.trackingId);
  const clientOrderId = firstString(payload?.client_order_id, payload?.order_id, payload?.clientOrderId);
  const statusId = firstString(payload?.status_id, payload?.statusId, payload?.event);
  const status = firstString(payload?.status, payload?.order_status, payload?.orderStatus);
  const eventDateRaw = firstString(payload?.event_timestamp, payload?.eventTimestamp, payload?.timestamp);
  const eventDate = eventDateRaw ? new Date(eventDateRaw) : new Date();

  if (!awb && !clientOrderId) {
    console.warn("Shadowfax webhook ignored: payload did not contain an AWB or client order ID");
    return res.status(200).json({ success: true, matched: false });
  }

  try {
    const identifiers: Record<string, unknown>[] = [];
    if (awb) identifiers.push({ shadowfaxAwbNumber: awb });
    if (clientOrderId) {
      identifiers.push({ shadowfaxClientOrderId: clientOrderId });
      if (mongoose.Types.ObjectId.isValid(clientOrderId)) identifiers.push({ _id: clientOrderId });
    }
    const order = await Order.findOne({ $or: identifiers });
    if (!order) {
      console.warn(`Shadowfax webhook received for an unknown order (awb=${awb || "n/a"}, clientOrderId=${clientOrderId || "n/a"})`);
      return res.status(200).json({ success: true, matched: false });
    }

    if (order.shadowfaxEventAt && eventDate.getTime() < order.shadowfaxEventAt.getTime()) {
      return res.status(200).json({ success: true, duplicate: true });
    }

    const normalizedStatus = (statusId || status).toLowerCase().replace(/[\s-]+/g, "_");
    const update: Record<string, unknown> = {
      ...(awb ? { shadowfaxAwbNumber: awb } : {}),
      ...(clientOrderId ? { shadowfaxClientOrderId: clientOrderId } : {}),
      ...(status ? { shadowfaxStatus: status } : {}),
      ...(statusId ? { shadowfaxStatusId: statusId } : {}),
      ...(firstString(payload?.remarks, payload?.comments, payload?.cancellation_remarks)
        ? { shadowfaxRemarks: firstString(payload?.remarks, payload?.comments, payload?.cancellation_remarks) }
        : {}),
      ...(firstString(payload?.current_location, payload?.currentLocation)
        ? { shadowfaxLocation: firstString(payload?.current_location, payload?.currentLocation) }
        : {}),
      ...(Number.isNaN(eventDate.getTime()) ? {} : { shadowfaxEventAt: eventDate }),
    };
    if (normalizedStatus === "delivered") update.status = "delivered";
    else if (["cancelled_by_customer", "cancelled"].includes(normalizedStatus)) update.status = "cancelled";
    else if (["picked", "recd_at_fwd_hub", "assigned_for_delivery", "ofd", "out_for_delivery"].includes(normalizedStatus)) update.status = "shipped";

    await Order.updateOne({ _id: order._id }, { $set: update });
    return res.status(200).json({ success: true, matched: true });
  } catch (error) {
    console.error("Shadowfax webhook processing failed:", error);
    return res.status(500).json({ success: false, message: "Could not process Shadowfax webhook" });
  }
});

// Prepaid forward-shipping quote for checkout.
router.post("/rate", async (req, res) => {
  const pincode = req.body?.destinationPincode;
  if (typeof pincode !== "string" || !/^\d{6}$/.test(pincode)) {
    return res.status(400).json({ success: false, message: "Valid 6-digit delivery pincode required" });
  }

  try {
    const data: any = await getForwardRate(pincode);
    if (data?.message !== "Success" || data?.shipping_rate == null || data?.gst == null) {
      return res.status(422).json({ success: false, message: data?.message || "Shadowfax rate is unavailable for this pincode" });
    }
    const shippingRate = Number(data.shipping_rate);
    const gst = Number(data.gst);
    if (!Number.isFinite(shippingRate) || !Number.isFinite(gst)) {
      return res.status(502).json({ success: false, message: "Shadowfax returned an invalid shipping rate" });
    }
    return res.json({ success: true, data: { zone: data.zone, shippingRate, gst, total: shippingRate + gst } });
  } catch (error: any) {
    return res.status(502).json({ success: false, message: error.message || "Could not fetch Shadowfax rate" });
  }
});

// Pincode Serviceability
router.get("/serviceability", async (req, res) => {
  try {
    const { pincode } = req.query;
    const requestedService = req.query.service ?? "seller_pickup";

    if (
      typeof pincode !== "string" ||
      !/^\d{6}$/.test(pincode)
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid 6-digit pincode required",
      });
    }

    const supportedServices = [
      "seller_pickup",
      "seller_delivery",
      "customer_delivery",
      "customer_pickup",
      "warehouse_pickup",
      "warehouse_return",
    ];
    // Older callers use "marketplace" to mean seller pickup. Preserve that
    // value while translating it to Shadowfax's current service identifier.
    const service = requestedService === "marketplace" ? "seller_pickup" : requestedService;
    if (typeof service !== "string" || !supportedServices.includes(service)) {
      return res.status(400).json({
        success: false,
        message: `Invalid service type. Use one of: ${supportedServices.join(", ")}`,
      });
    }

    const data = await checkServiceability(
      service as "seller_pickup" | "seller_delivery" | "customer_delivery" | "customer_pickup" | "warehouse_pickup" | "warehouse_return",
      pincode
    );

    res.json({ success: true, data });
  } catch (error: any) {
    res.status(502).json({
      success: false,
      message: error.message,
    });
  }
});

// Forward Order
router.post("/forward/orders", authenticate, isAdmin, async (req, res) => {
  try {
    const data = await createForwardOrder(req.body);
    res.json({ success: true, data });
  } catch (error: any) {
    res.status(502).json({
      success: false,
      message: error.message,
    });
  }
});

// Forward Tracking
router.get("/forward/track/:awb", authenticate, isAdmin, async (req, res) => {
  try {
    const data = await trackForwardOrder(req.params.awb);
    res.json({ success: true, data });
  } catch (error: any) {
    res.status(502).json({
      success: false,
      message: error.message,
    });
  }
});

// Reverse Pickup
router.post("/reverse/orders", authenticate, isAdmin, async (req, res) => {
  try {
    const data = await createReverseOrder(req.body);
    res.json({ success: true, data });
  } catch (error: any) {
    res.status(502).json({
      success: false,
      message: error.message,
    });
  }
});

// Reverse Tracking
router.get("/reverse/track/:awb", authenticate, isAdmin, async (req, res) => {
  try {
    const data = await trackReverseOrder(req.params.awb);
    res.json({ success: true, data });
  } catch (error: any) {
    res.status(502).json({
      success: false,
      message: error.message,
    });
  }
});

export default router;
