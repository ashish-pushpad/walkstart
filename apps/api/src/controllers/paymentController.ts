import type { RequestHandler } from "express";
import { authenticatedUserId } from "../middleware/auth";
import { asyncHandler } from "../utils/asyncHandler";
import { getOrCreateCurrentPayment, getPayment, markMockPaymentPaid } from "../services/paymentService";

export const current: RequestHandler = asyncHandler(async (req, res) => {
  res.json(await getOrCreateCurrentPayment(authenticatedUserId(req)));
});

export const details: RequestHandler = asyncHandler(async (req, res) => {
  res.json(await getPayment(String(req.params.id), authenticatedUserId(req)));
});

export const mockPay: RequestHandler = asyncHandler(async (req, res) => {
  res.json(await markMockPaymentPaid(String(req.params.id), authenticatedUserId(req)));
});
