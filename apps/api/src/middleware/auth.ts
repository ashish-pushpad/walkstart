import type { NextFunction, Request, Response } from "express";
import jwt, { JwtPayload } from "jsonwebtoken";
import { env } from "../config/env";
import { ApiError } from "../utils/apiError";

export function authenticatedUserId(req: Request) {
  if (!req.userId) throw new ApiError(401, "Authentication required");
  return req.userId;
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return res.status(401).json({ error: "Authentication required" });
  try {
    const payload = jwt.verify(header.slice(7), env.jwtSecret) as JwtPayload;
    if (typeof payload.userId !== "string") return res.status(401).json({ error: "Invalid or expired session" });
    req.userId = payload.userId;
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired session" });
  }
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) {
    try {
      const payload = jwt.verify(header.slice(7), env.jwtSecret) as JwtPayload;
      req.userId = typeof payload.userId === "string" ? payload.userId : undefined;
    } catch {
      req.userId = undefined;
    }
  }
  next();
}
