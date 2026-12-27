import type { RequestHandler } from "express";
import { authenticatedUserId } from "../middleware/auth";
import { asyncHandler } from "../utils/asyncHandler";
import {
  addToNextTrip,
  listNextTrip,
  listSavedPlaces,
  removeFromNextTrip,
  savePlace,
  unsavePlace,
} from "../services/collectionService";

export const savedPlaces: RequestHandler = asyncHandler(async (req, res) => {
  res.json(await listSavedPlaces(authenticatedUserId(req)));
});

export const save: RequestHandler = asyncHandler(async (req, res) => {
  res.status(201).json(await savePlace(authenticatedUserId(req), String(req.params.placeId)));
});

export const unsave: RequestHandler = asyncHandler(async (req, res) => {
  res.json(await unsavePlace(authenticatedUserId(req), String(req.params.placeId)));
});

export const nextTrip: RequestHandler = asyncHandler(async (req, res) => {
  res.json(await listNextTrip(authenticatedUserId(req)));
});

export const addToTrip: RequestHandler = asyncHandler(async (req, res) => {
  res.status(201).json(await addToNextTrip(authenticatedUserId(req), String(req.params.placeId)));
});

export const removeFromTrip: RequestHandler = asyncHandler(async (req, res) => {
  res.json(await removeFromNextTrip(authenticatedUserId(req), String(req.params.placeId)));
});
