import { z } from "zod";

export const coordinatesSchema = z.object({
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
});

export const autocompleteQuerySchema = z.string().trim().min(2).max(200);

export const placeIdSchema = z.string().trim().min(1).max(255);
