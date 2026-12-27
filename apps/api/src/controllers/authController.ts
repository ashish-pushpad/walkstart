import type { RequestHandler } from "express";
import { authenticatedUserId } from "../middleware/auth";
import { asyncHandler } from "../utils/asyncHandler";
import { loginSchema, registerSchema } from "../validators/authValidators";
import { getCurrentUser, loginUser, registerUser } from "../services/authService";

export const register: RequestHandler = asyncHandler(async (req, res) => {
  const input = registerSchema.parse(req.body);
  res.status(201).json(await registerUser(input));
});

export const login: RequestHandler = asyncHandler(async (req, res) => {
  const input = loginSchema.parse(req.body);
  res.json(await loginUser(input));
});

export const logout: RequestHandler = (_req, res) => {
  res.json({ ok: true });
};

export const me: RequestHandler = asyncHandler(async (req, res) => {
  res.json(await getCurrentUser(authenticatedUserId(req)));
});
