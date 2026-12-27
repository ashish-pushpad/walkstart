import type { RequestHandler } from "express";
import { authenticatedUserId } from "../middleware/auth";
import { asyncHandler } from "../utils/asyncHandler";
import { createPlaceSchema, nearbyPlacesSchema, placeSchema } from "../validators/placeValidators";
import {
  createPlace,
  deletePlace,
  getPlace,
  likePlace,
  listNearbyPlaces,
  listPlaces,
  unlikePlace,
  updatePlace,
} from "../services/placeService";

export const list: RequestHandler = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(30, Math.max(1, Number(req.query.limit) || 12));
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
  const category = typeof req.query.category === "string" ? req.query.category : "";
  const city = typeof req.query.city === "string" ? req.query.city : "";
  const sort = req.query.sort === "loved" ? "loved" : "newest";
  res.json(await listPlaces({ page, limit, search, category, city, sort }));
});

export const nearby: RequestHandler = asyncHandler(async (req, res) => {
  const input = nearbyPlacesSchema.parse(req.body);
  res.json(await listNearbyPlaces(input));
});

export const details: RequestHandler = asyncHandler(async (req, res) => {
  res.json(await getPlace(String(req.params.id), req.userId));
});

export const create: RequestHandler = asyncHandler(async (req, res) => {
  const input = createPlaceSchema.parse(req.body);
  res.status(201).json(await createPlace(input, authenticatedUserId(req)));
});

export const update: RequestHandler = asyncHandler(async (req, res) => {
  const input = placeSchema.parse(req.body);
  res.json(await updatePlace(String(req.params.id), input, authenticatedUserId(req)));
});

export const remove: RequestHandler = asyncHandler(async (req, res) => {
  res.json(await deletePlace(String(req.params.id), authenticatedUserId(req)));
});

export const like: RequestHandler = asyncHandler(async (req, res) => {
  res.json(await likePlace(String(req.params.id), authenticatedUserId(req)));
});

export const unlike: RequestHandler = asyncHandler(async (req, res) => {
  res.json(await unlikePlace(String(req.params.id), authenticatedUserId(req)));
});
