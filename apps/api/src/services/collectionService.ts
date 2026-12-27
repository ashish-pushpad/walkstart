import { prisma } from "../database/prisma";
import { placeInclude } from "../database/includes";

export async function listSavedPlaces(userId: string) {
  const rows = await prisma.savedPlace.findMany({
    where: { userId },
    include: { place: { include: placeInclude } },
    orderBy: { createdAt: "desc" },
  });
  return rows.map((row) => row.place);
}

export async function savePlace(userId: string, placeId: string) {
  await prisma.savedPlace.upsert({
    where: { userId_placeId: { userId, placeId } },
    update: {},
    create: { userId, placeId },
  });
  return { saved: true };
}

export async function unsavePlace(userId: string, placeId: string) {
  await prisma.savedPlace.deleteMany({ where: { userId, placeId } });
  return { saved: false };
}

export async function listNextTrip(userId: string) {
  const rows = await prisma.nextTrip.findMany({
    where: { userId },
    include: { place: { include: placeInclude } },
    orderBy: { createdAt: "desc" },
  });
  return rows.map((row) => row.place);
}

export async function addToNextTrip(userId: string, placeId: string) {
  await prisma.nextTrip.upsert({
    where: { userId_placeId: { userId, placeId } },
    update: {},
    create: { userId, placeId },
  });
  return { inNextTrip: true };
}

export async function removeFromNextTrip(userId: string, placeId: string) {
  await prisma.nextTrip.deleteMany({ where: { userId, placeId } });
  return { inNextTrip: false };
}
