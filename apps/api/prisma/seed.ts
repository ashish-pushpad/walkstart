import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  await prisma.like.deleteMany();
  await prisma.savedPlace.deleteMany();
  await prisma.nextTrip.deleteMany();
  await prisma.place.deleteMany();
  await prisma.userBadge.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.badge.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash("walkstart123", 12);
  const maya = await prisma.user.create({ data: { name: "Maya Kapoor", email: "maya@walkstart.demo", passwordHash, city: "Mumbai", bio: "Coastal walks, old cafes and stories hiding in plain sight." } });
  const arjun = await prisma.user.create({ data: { name: "Arjun Mehta", email: "arjun@walkstart.demo", passwordHash, city: "Delhi", bio: "Finding quiet corners in loud cities." } });
  const zoe = await prisma.user.create({ data: { name: "Zoe Fernandes", email: "zoe@walkstart.demo", passwordHash, city: "Goa", bio: "Maps less travelled, sea more often." } });

  const places = [
    ["Khotachiwadi Lane", "A pocket-sized Portuguese lane with painted homes, shade trees and an easy sense of time slowing down.", "Historical Places", "Mumbai", "Girgaon, Mumbai", "https://images.unsplash.com/photo-1599661046827-dacff0c0f09a?auto=format&fit=crop&w=1200&q=80"],
    ["Café 1947 Courtyard", "A leafy, musical hideaway for coffee and long conversations away from the main road.", "Cafés", "Goa", "Fontainhas, Panaji", "https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=1200&q=80"],
    ["Sunder Nursery Gate", "A quieter garden route with Mughal ruins, birdlife and beautifully kept walking paths.", "Parks and Gardens", "Delhi", "Nizamuddin, New Delhi", "https://images.unsplash.com/photo-1578301978018-3005759f48f7?auto=format&fit=crop&w=1200&q=80"],
    ["Versova Koli Hut Trail", "A small coastal walking path past fishing huts, painted boats and open sunset views.", "Viewpoints", "Mumbai", "Versova, Mumbai", "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80"],
    ["Chandni Chowk Spice Nook", "A family-run spice counter tucked behind a spice shop, known for fresh blends and warm advice.", "Food and Street Food", "Delhi", "Khari Baoli, Delhi", "https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=1200&q=80"],
    ["Divar Island Ferry Walk", "Take the short ferry and follow narrow roads through fields, old chapels and riverside trees.", "Nature", "Goa", "Divar Island, Goa", "https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=1200&q=80"],
  ] as const;

  for (let i = 0; i < places.length; i++) {
    const [name, description, category, city, address, coverImage] = places[i];
    await prisma.place.create({
      data: { name, description, category, city, address, coverImage, googleMapsUrl: "https://www.openstreetmap.org/", contributorId: [maya, arjun, zoe][i % 3].id },
    });
  }

  const allPlaces = await prisma.place.findMany();
  const likerIds = [maya.id, arjun.id, zoe.id];
  for (let i = 0; i < allPlaces.length; i++) {
    for (let j = 0; j < Math.min(i + 1, likerIds.length); j++) {
      const liker = likerIds[j];
      if (liker !== allPlaces[i].contributorId) {
        await prisma.like.create({ data: { userId: liker, placeId: allPlaces[i].id } });
      }
    }
  }

  await prisma.payment.create({ data: { userId: maya.id, amount: 499, status: "UNPAID" } });

  for (const user of [maya, arjun, zoe]) {
    const placeCount = await prisma.place.count({ where: { contributorId: user.id } });
    const loveCount = await prisma.like.count({ where: { place: { contributorId: user.id }, userId: { not: user.id } } });
    const contributionThresholds: Array<[number, string]> = [[1, "First Explorer"], [5, "Local Explorer"], [10, "City Explorer"], [25, "Hidden Gem Hunter"], [50, "City Collector"]];
    const loveThresholds: Array<[number, string]> = [[10, "People's Choice"], [25, "Local Favourite"], [50, "Community Star"], [100, "Hidden Gem Expert"], [250, "City Legend"]];
    for (const [threshold, name] of contributionThresholds) if (placeCount >= threshold) {
      const badge = await prisma.badge.upsert({ where: { name_type: { name: name as string, type: "CONTRIBUTION" } }, update: {}, create: { name: name as string, description: `${threshold} places discovered`, icon: "compass", threshold: threshold as number, type: "CONTRIBUTION" } });
      await prisma.userBadge.create({ data: { userId: user.id, badgeId: badge.id } }).catch(() => undefined);
    }
    for (const [threshold, name] of loveThresholds) if (loveCount >= threshold) {
      const badge = await prisma.badge.upsert({ where: { name_type: { name: name as string, type: "COMMUNITY_LOVE" } }, update: {}, create: { name: name as string, description: `${threshold} community likes`, icon: "heart", threshold: threshold as number, type: "COMMUNITY_LOVE" } });
      await prisma.userBadge.create({ data: { userId: user.id, badgeId: badge.id } }).catch(() => undefined);
    }
  }

  console.log("Seeded Walkstart demo data");
  console.log("Demo login: maya@walkstart.demo / walkstart123");
}

main().finally(() => prisma.$disconnect());
