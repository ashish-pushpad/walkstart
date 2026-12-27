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

export async function getCommunityHub() {
  const [users, recentPlaces, recentBadges, popularPlaces] = await Promise.all([
    prisma.user.findMany({
      select: {
        id: true,
        name: true,
        avatar: true,
        city: true,
        places: {
          select: {
            id: true,
            likes: { select: { userId: true } },
          },
        },
        badges: {
          orderBy: { awardedAt: "desc" },
          select: {
            id: true,
            awardedAt: true,
            badge: { select: { id: true, name: true, description: true, icon: true, type: true } },
          },
        },
      },
    }),
    prisma.place.findMany({
      take: 6,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        city: true,
        category: true,
        coverImage: true,
        createdAt: true,
        contributor: { select: { id: true, name: true, avatar: true } },
        _count: { select: { likes: true } },
      },
    }),
    prisma.userBadge.findMany({
      take: 8,
      orderBy: { awardedAt: "desc" },
      select: {
        id: true,
        awardedAt: true,
        user: { select: { id: true, name: true, avatar: true } },
        badge: { select: { id: true, name: true, description: true, icon: true, type: true } },
      },
    }),
    prisma.place.findMany({
      take: 3,
      orderBy: [{ likes: { _count: "desc" } }, { createdAt: "desc" }],
      select: {
        id: true,
        name: true,
        city: true,
        category: true,
        coverImage: true,
        createdAt: true,
        contributor: { select: { id: true, name: true, avatar: true } },
        _count: { select: { likes: true } },
      },
    }),
  ]);

  const contributors = users
    .map((user) => {
      const placeCount = user.places.length;
      const communityLove = user.places.reduce(
        (sum, place) => sum + place.likes.filter((like) => like.userId !== user.id).length,
        0,
      );
      return {
        id: user.id,
        name: user.name,
        avatar: user.avatar,
        city: user.city,
        placeCount,
        communityLove,
        badgeCount: user.badges.length,
        badges: user.badges.slice(0, 3).map((item) => item.badge),
      };
    })
    .filter((user) => user.placeCount > 0 || user.communityLove > 0)
    .sort((a, b) => (b.placeCount - a.placeCount) || (b.communityLove - a.communityLove) || a.name.localeCompare(b.name));

  const activity = [
    ...recentPlaces.map((place) => ({
      id: `place-${place.id}`,
      kind: "place" as const,
      createdAt: place.createdAt,
      actor: place.contributor,
      place: {
        id: place.id,
        name: place.name,
        city: place.city,
        category: place.category,
        coverImage: place.coverImage,
        likes: place._count.likes,
      },
    })),
    ...recentBadges.map((item) => ({
      id: `badge-${item.id}`,
      kind: "badge" as const,
      createdAt: item.awardedAt,
      actor: item.user,
      badge: item.badge,
    })),
  ]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 12);

  return {
    explorers: contributors.slice(0, 8),
    leaderboard: contributors.slice(0, 10),
    popularContributions: popularPlaces.filter((place) => place._count.likes > 0).map((place) => ({
      id: place.id,
      name: place.name,
      city: place.city,
      category: place.category,
      coverImage: place.coverImage,
      likes: place._count.likes,
      contributor: place.contributor,
    })),
    activity,
  };
}
