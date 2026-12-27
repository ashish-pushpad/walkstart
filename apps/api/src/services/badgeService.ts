import { prisma } from "../database/prisma";

export async function recalculateBadges(userId: string) {
  const [placeCount, communityLikes] = await Promise.all([
    prisma.place.count({ where: { contributorId: userId } }),
    prisma.like.count({
      where: { place: { contributorId: userId }, userId: { not: userId } },
    }),
  ]);
  const contribution = [
    ["First Explorer", "1", 1],
    ["Local Explorer", "5", 5],
    ["City Explorer", "10", 10],
    ["Hidden Gem Hunter", "25", 25],
    ["City Collector", "50", 50],
  ] as const;
  const love = [
    ["People's Choice", "10", 10],
    ["Local Favourite", "25", 25],
    ["Community Star", "50", 50],
    ["Hidden Gem Expert", "100", 100],
    ["City Legend", "250", 250],
  ] as const;

  await prisma.$transaction(async (tx) => {
    for (const [name, thresholdText, threshold] of contribution) {
      const badge = await tx.badge.upsert({
        where: { name_type: { name, type: "CONTRIBUTION" } },
        update: { threshold },
        create: { name, description: `${thresholdText} places discovered`, icon: "compass", threshold, type: "CONTRIBUTION" },
      });
      if (placeCount >= threshold) {
        await tx.userBadge.upsert({
          where: { userId_badgeId: { userId, badgeId: badge.id } },
          update: {},
          create: { userId, badgeId: badge.id },
        });
      } else {
        await tx.userBadge.deleteMany({ where: { userId, badgeId: badge.id } });
      }
    }
    for (const [name, thresholdText, threshold] of love) {
      const badge = await tx.badge.upsert({
        where: { name_type: { name, type: "COMMUNITY_LOVE" } },
        update: { threshold },
        create: { name, description: `${thresholdText} community likes`, icon: "heart", threshold, type: "COMMUNITY_LOVE" },
      });
      if (communityLikes >= threshold) {
        await tx.userBadge.upsert({
          where: { userId_badgeId: { userId, badgeId: badge.id } },
          update: {},
          create: { userId, badgeId: badge.id },
        });
      } else {
        await tx.userBadge.deleteMany({ where: { userId, badgeId: badge.id } });
      }
    }
  });
}
