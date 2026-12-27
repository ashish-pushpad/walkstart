import type { RequestHandler } from "express";
import { asyncHandler } from "../utils/asyncHandler";
import { autocompleteQuerySchema, coordinatesSchema, placeIdSchema } from "../validators/mapsValidators";
import { autocompletePlaces, getPlaceDetails, reverseGeocode } from "../services/mapsService";

export const reverseGeocodeLocation: RequestHandler = asyncHandler(async (req, res) => {
  const coordinates = coordinatesSchema.parse(req.body);
  res.json(await reverseGeocode(coordinates));
});

export const autocomplete: RequestHandler = asyncHandler(async (req, res) => {
  const input = autocompleteQuerySchema.parse(req.query.input);
  res.json(await autocompletePlaces(input));
});

export const placeDetails: RequestHandler = asyncHandler(async (req, res) => {
  const placeId = placeIdSchema.parse(req.params.placeId);
  res.json(await getPlaceDetails(placeId));
});
