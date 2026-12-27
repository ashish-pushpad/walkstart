import type { RequestHandler } from "express";
import { authenticatedUserId } from "../middleware/auth";
import { asyncHandler } from "../utils/asyncHandler";
import { updateProfileSchema } from "../validators/userValidators";
import { getCommunityHub, getPublicProfile, listUserBadges, listUserPlaces, updateProfile } from "../services/userService";

export const community: RequestHandler = asyncHandler(async (_req, res) => {
  res.json(await getCommunityHub());
});

export const profile: RequestHandler = asyncHandler(async (req, res) => {
  res.json(await getPublicProfile(String(req.params.id)));
});

export const updateCurrentProfile: RequestHandler = asyncHandler(async (req, res) => {
  const input = updateProfileSchema.parse(req.body);
  res.json(await updateProfile(authenticatedUserId(req), input));
});

export const places: RequestHandler = asyncHandler(async (req, res) => {
  res.json(await listUserPlaces(String(req.params.id)));
});

export const badges: RequestHandler = asyncHandler(async (req, res) => {
  res.json(await listUserBadges(String(req.params.id)));
});
