import type { Prisma } from "@prisma/client";
import { prisma } from "../database/prisma";
import { placeInclude } from "../database/includes";
import { ApiError } from "../utils/apiError";
import { googleMapsUrl } from "../utils/maps";
import type { z } from "zod";
import type { createPlaceSchema, nearbyPlacesSchema, placeSchema } from "../validators/placeValidators";
import { recalculateBadges } from "./badgeService";

type CreatePlaceInput = z.infer<typeof createPlaceSchema>;
type UpdatePlaceInput = z.infer<typeof placeSchema>;
type NearbyInput = z.infer<typeof nearbyPlacesSchema>;

export async function listPlaces(options: {
  page: number;
  limit: number;
  search: string;
  category: string;
  city: string;
  sort: "loved" | "newest";
}) {
  const { page, limit, search, category, city, sort } = options;
  const where: Prisma.PlaceWhereInput = {
    ...(search ? { OR: [{ name: { contains: search } }, { city: { contains: search } }, { description: { contains: search } }] } : {}),
    ...(category ? { category } : {}),
    ...(city ? { city: { contains: city } } : {}),
  };
  const [places, total] = await Promise.all([
    prisma.place.findMany({
      where,
      include: placeInclude,
      orderBy: sort === "loved" ? [{ likes: { _count: "desc" } }, { createdAt: "desc" }] : { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.place.count({ where }),
  ]);
  return { items: places, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

export async function listNearbyPlaces({ latitude, longitude, radius, page, limit }: NearbyInput) {
  const latitudeDelta = radius / 111_320;
  const longitudeDelta = Math.min(180, radius / (111_320 * Math.max(Math.cos(latitude * Math.PI / 180), 0.000001)));
  const west = longitude - longitudeDelta;
  const east = longitude + longitudeDelta;
  const longitudeRanges = longitudeDelta >= 180
    ? [{ minimum: -180, maximum: 180 }]
    : west < -180
      ? [{ minimum: -180, maximum: east }, { minimum: west + 360, maximum: 180 }]
      : east > 180
        ? [{ minimum: west, maximum: 180 }, { minimum: -180, maximum: east - 360 }]
        : [{ minimum: west, maximum: east }];
  const candidates = await prisma.place.findMany({
    where: {
      latitude: { gte: Math.max(-90, latitude - latitudeDelta), lte: Math.min(90, latitude + latitudeDelta) },
      ...(longitudeRanges.length === 1
        ? { longitude: { gte: longitudeRanges[0].minimum, lte: longitudeRanges[0].maximum } }
        : { OR: longitudeRanges.map((range) => ({ longitude: { gte: range.minimum, lte: range.maximum } })) }),
    },
    include: placeInclude,
  });
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const nearby = candidates.flatMap((place) => {
    if (place.latitude === null || place.longitude === null) return [];
    const deltaLatitude = radians(place.latitude - latitude);
    const deltaLongitude = radians(place.longitude - longitude);
    const haversine = Math.sin(deltaLatitude / 2) ** 2
      + Math.cos(radians(latitude)) * Math.cos(radians(place.latitude)) * Math.sin(deltaLongitude / 2) ** 2;
    const arc = 2 * Math.atan2(Math.sqrt(Math.max(0, Math.min(1, haversine))), Math.sqrt(Math.max(0, 1 - haversine)));
    const distanceMeters = 6_371_000 * arc;
    return distanceMeters <= radius ? [{ ...place, distanceMeters, distanceKm: distanceMeters / 1000 }] : [];
  }).sort((a, b) => a.distanceMeters - b.distanceMeters);
  const start = (page - 1) * limit;
  return {
    items: nearby.slice(start, start + limit),
    pagination: { page, limit, total: nearby.length, pages: Math.ceil(nearby.length / limit) },
  };
}

export async function getPlace(placeId: string, userId?: string) {
  const place = await prisma.place.findUnique({ where: { id: placeId }, include: placeInclude });
  if (!place) throw new ApiError(404, "Place not found");
  if (!userId) return { ...place, liked: false, saved: false, inNextTrip: false };
  const [like, savedPlace, nextTrip] = await Promise.all([
    prisma.like.findUnique({ where: { userId_placeId: { userId, placeId: place.id } } }),
    prisma.savedPlace.findUnique({ where: { userId_placeId: { userId, placeId: place.id } } }),
    prisma.nextTrip.findUnique({ where: { userId_placeId: { userId, placeId: place.id } } }),
  ]);
  return { ...place, liked: !!like, saved: !!savedPlace, inNextTrip: !!nextTrip };
}

export async function createPlace(input: CreatePlaceInput, userId: string) {
  const normalizedName = input.name.toLowerCase().replace(/\s+/g, " ").trim();
  const duplicate = await prisma.place.findFirst({
    where: { contributorId: userId, name: { contains: normalizedName }, city: input.city },
  });
  if (duplicate) throw new ApiError(409, "You have already submitted a similar place");
  const place = await prisma.place.create({
    data: {
      ...input,
      googleMapsUrl: input.googleMapsUrl || googleMapsUrl(input.latitude, input.longitude),
      coverImage: input.coverImage || null,
      state: input.state || null,
      country: input.country || null,
      googlePlaceId: input.googlePlaceId || null,
      contributorId: userId,
    },
  });
  await recalculateBadges(userId);
  return place;
}

export async function updatePlace(placeId: string, input: UpdatePlaceInput, userId: string) {
  const place = await prisma.place.findUnique({ where: { id: placeId } });
  if (!place) throw new ApiError(404, "Place not found");
  if (place.contributorId !== userId) throw new ApiError(403, "You can only edit places you added");
  return prisma.place.update({ where: { id: place.id }, data: input });
}

export async function deletePlace(placeId: string, userId: string) {
  const place = await prisma.place.findUnique({ where: { id: placeId } });
  if (!place) throw new ApiError(404, "Place not found");
  if (place.contributorId !== userId) throw new ApiError(403, "You can only delete places you added");
  await prisma.place.delete({ where: { id: place.id } });
  await recalculateBadges(userId);
  return { ok: true };
}

export async function likePlace(placeId: string, userId: string) {
  const place = await prisma.place.findUnique({ where: { id: placeId } });
  if (!place) throw new ApiError(404, "Place not found");
  if (place.contributorId === userId) throw new ApiError(403, "You cannot like your own recommendation");
  await prisma.like.upsert({
    where: { userId_placeId: { userId, placeId: place.id } },
    update: {},
    create: { userId, placeId: place.id },
  });
  await recalculateBadges(place.contributorId);
  return { liked: true, likes: await prisma.like.count({ where: { placeId: place.id } }) };
}

export async function unlikePlace(placeId: string, userId: string) {
  const place = await prisma.place.findUnique({ where: { id: placeId } });
  if (!place) throw new ApiError(404, "Place not found");
  await prisma.like.deleteMany({ where: { userId, placeId: place.id } });
  await recalculateBadges(place.contributorId);
  return { liked: false, likes: await prisma.like.count({ where: { placeId: place.id } }) };
}
