import { prisma } from "../database/prisma";
import { placeInclude } from "../database/includes";
import { ApiError } from "../utils/apiError";
import type { z } from "zod";
import type { updateProfileSchema } from "../validators/userValidators";
import { recalculateBadges } from "./badgeService";

type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export async function getPublicProfile(userId: string) {
  await recalculateBadges(userId);
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      places: { include: placeInclude, orderBy: { createdAt: "desc" } },
      badges: { include: { badge: true }, orderBy: { awardedAt: "desc" } },
    },
  });
  if (!user) throw new ApiError(404, "User not found");
  const placeCount = user.places.length;
  const communityLove = await prisma.like.count({
    where: { place: { contributorId: user.id }, userId: { not: user.id } },
  });
  const {
    passwordHash, email, latitude, longitude, accuracy, formattedAddress,
    locationCity, state, country, postalCode, ...safe
  } = user;
  return { ...safe, placeCount, communityLove };
}

export async function updateProfile(userId: string, input: UpdateProfileInput) {
  const user = await prisma.user.update({
    where: { id: userId },
    data: { ...input, avatar: input.avatar || null },
  });
  const { passwordHash, ...safe } = user;
  return safe;
}

export async function listUserPlaces(userId: string) {
  return prisma.place.findMany({
    where: { contributorId: userId },
    include: placeInclude,
    orderBy: { createdAt: "desc" },
  });
}

export async function listUserBadges(userId: string) {
  await recalculateBadges(userId);
  return prisma.userBadge.findMany({ where: { userId }, include: { badge: true } });
}
