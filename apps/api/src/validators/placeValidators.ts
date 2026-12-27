import { z } from "zod";

export const placeSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(10).max(2000),
  category: z.string().trim().min(1),
  city: z.string().trim().min(2).max(80),
  address: z.string().trim().min(3).max(500),
  latitude: z.number().finite().min(-90).max(90).optional().nullable(),
  longitude: z.number().finite().min(-180).max(180).optional().nullable(),
  state: z.string().trim().max(120).nullable().optional(),
  country: z.string().trim().max(120).nullable().optional(),
  googlePlaceId: z.string().trim().max(255).nullable().optional(),
  googleMapsUrl: z.string().trim().url().optional().or(z.literal("")),
  coverImage: z.string().trim().url().optional().or(z.literal(""))
    .or(z.string().max(2_000_000).regex(/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/)),
});

export const createPlaceSchema = placeSchema.extend({
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
});

export const nearbyPlacesSchema = z.object({
  latitude: z.coerce.number().finite().min(-90).max(90),
  longitude: z.coerce.number().finite().min(-180).max(180),
  radius: z.coerce.number().int().min(100).max(100_000).default(25_000),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(30).default(12),
});
