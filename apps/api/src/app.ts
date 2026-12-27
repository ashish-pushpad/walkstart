import path from "node:path";
import express from "express";
import cors from "cors";
import { env } from "./config/env";
import { errorHandler } from "./middleware/errorHandler";
import authRoutes from "./routes/authRoutes";
import { nextTripRouter, savedPlacesRouter } from "./routes/collectionRoutes";
import locationRoutes from "./routes/locationRoutes";
import mapsRoutes from "./routes/mapsRoutes";
import paymentRoutes from "./routes/paymentRoutes";
import placeRoutes from "./routes/placeRoutes";
import userRoutes from "./routes/userRoutes";

export const app = express();

app.use(cors({ origin: env.webOrigin, credentials: true }));
app.use(express.json({ limit: "2mb" }));

app.get("/api/health", (_req, res) => res.json({ ok: true, service: "walkstart-api" }));
app.use("/api/auth", authRoutes);
app.use("/api/location", locationRoutes);
app.use("/api/maps", mapsRoutes);
app.use("/api/places", placeRoutes);
app.use("/api/saved-places", savedPlacesRouter);
app.use("/api/next-trip", nextTripRouter);
app.use("/api/users", userRoutes);
app.use("/api/payments", paymentRoutes);

const webBuildPath = path.resolve(process.cwd(), "../web/dist");
app.use(express.static(webBuildPath));
app.use((req, res, next) => {
  if (req.method !== "GET" || req.path.startsWith("/api")) return next();
  res.sendFile(path.join(webBuildPath, "index.html"), (error) => {
    if (error) next(error);
  });
});

app.use(errorHandler);
