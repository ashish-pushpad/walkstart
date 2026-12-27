import "dotenv/config";
import express, { NextFunction, Request, Response } from "express";
import cors from "cors";
import bcrypt from "bcryptjs";
import jwt, { JwtPayload } from "jsonwebtoken";
import { z } from "zod";
import { PrismaClient } from "@prisma/client";

const app = express();
const prisma = new PrismaClient();
const JWT_SECRET = process.env.JWT_SECRET || "walkstart-development-secret";

app.use(cors({ origin: process.env.WEB_ORIGIN || "http://localhost:5173", credentials: true }));
app.use(express.json({ limit: "2mb" }));

type AuthedRequest = Request & { userId?: string };

function signToken(userId: string) {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: "7d" });
}

function auth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return res.status(401).json({ error: "Authentication required" });
  try {
    const payload = jwt.verify(header.slice(7), JWT_SECRET) as JwtPayload;
    req.userId = payload.userId;
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired session" });
  }
}

function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) {
    try {
      const payload = jwt.verify(header.slice(7), JWT_SECRET) as JwtPayload;
      req.userId = payload.userId;
    } catch {
      req.userId = undefined;
    }
  }
  next();
}

async function recalculateBadges(userId: string) {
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

const placeInclude = {
  contributor: { select: { id: true, name: true, avatar: true, city: true } },
  _count: { select: { likes: true, saves: true } },
};

app.get("/api/health", (_req, res) => res.json({ ok: true, service: "walkstart-api" }));

app.post("/api/auth/register", async (req, res, next) => {
  try {
    const body = z.object({
      name: z.string().trim().min(2).max(80),
      email: z.string().trim().email().toLowerCase(),
      password: z.string().min(8).max(72),
      city: z.string().trim().max(80).optional(),
    }).parse(req.body);
    if (await prisma.user.findUnique({ where: { email: body.email } })) {
      return res.status(409).json({ error: "An account with this email already exists" });
    }
    const user = await prisma.user.create({
      data: { name: body.name, email: body.email, city: body.city || "", passwordHash: await bcrypt.hash(body.password, 12) },
    });
    await recalculateBadges(user.id);
    res.status(201).json({ token: signToken(user.id), user: { id: user.id, name: user.name, email: user.email, city: user.city, avatar: user.avatar } });
  } catch (error) { next(error); }
});

app.post("/api/auth/login", async (req, res, next) => {
  try {
    const body = z.object({ email: z.string().email(), password: z.string().min(1) }).parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: body.email.toLowerCase() } });
    if (!user || !(await bcrypt.compare(body.password, user.passwordHash))) {
      return res.status(401).json({ error: "Invalid email or password" });
    }
    res.json({ token: signToken(user.id), user: { id: user.id, name: user.name, email: user.email, city: user.city, avatar: user.avatar } });
  } catch (error) { next(error); }
});

app.post("/api/auth/logout", auth, (_req, res) => res.json({ ok: true }));

app.get("/api/auth/me", auth, async (req: AuthedRequest, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.userId } });
    if (!user) return res.status(404).json({ error: "User not found" });
    const { passwordHash, ...safe } = user;
    res.json(safe);
  } catch (error) { next(error); }
});

app.get("/api/places", async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(30, Math.max(1, Number(req.query.limit) || 12));
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
    const category = typeof req.query.category === "string" ? req.query.category : "";
    const city = typeof req.query.city === "string" ? req.query.city : "";
    const sort = req.query.sort === "loved" ? "loved" : "newest";
    const where: any = {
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
    res.json({ items: places, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) { next(error); }
});

app.get("/api/places/:id", optionalAuth, async (req: AuthedRequest, res, next) => {
  try {
    const place = await prisma.place.findUnique({ where: { id: String(req.params.id) }, include: placeInclude });
    if (!place) return res.status(404).json({ error: "Place not found" });
    let liked = false, saved = false, inNextTrip = false;
    if (req.userId) {
      const like = await prisma.like.findUnique({ where: { userId_placeId: { userId: req.userId, placeId: place.id } } });
      const savedPlace = await prisma.savedPlace.findUnique({ where: { userId_placeId: { userId: req.userId, placeId: place.id } } });
      const nextTrip = await prisma.nextTrip.findUnique({ where: { userId_placeId: { userId: req.userId, placeId: place.id } } });
      liked = !!like;
      saved = !!savedPlace;
      inNextTrip = !!nextTrip;
    }
    res.json({ ...place, liked, saved, inNextTrip });
  } catch (error) { next(error); }
});

const placeSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(10).max(2000),
  category: z.string().trim().min(1),
  city: z.string().trim().min(2).max(80),
  address: z.string().trim().min(3).max(300),
  latitude: z.number().finite().optional().nullable(),
  longitude: z.number().finite().optional().nullable(),
  mapUrl: z.string().trim().url().optional().or(z.literal("")),
  coverImage: z.string().trim().url().optional().or(z.literal(""))
    .or(z.string().max(2_000_000).regex(/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/)),
});

app.post("/api/places", auth, async (req: AuthedRequest, res, next) => {
  try {
    const body = placeSchema.parse(req.body);
    const normalizedName = body.name.toLowerCase().replace(/\s+/g, " ").trim();
    const duplicate = await prisma.place.findFirst({
      where: { contributorId: req.userId, name: { contains: normalizedName, mode: "insensitive" }, city: body.city },
    });
    if (duplicate) return res.status(409).json({ error: "You have already submitted a similar place" });
    const place = await prisma.place.create({ data: { ...body, mapUrl: body.mapUrl || null, coverImage: body.coverImage || null, contributorId: req.userId! } });
    await recalculateBadges(req.userId!);
    res.status(201).json(place);
  } catch (error) { next(error); }
});

app.put("/api/places/:id", auth, async (req: AuthedRequest, res, next) => {
  try {
    const body = placeSchema.parse(req.body);
    const place = await prisma.place.findUnique({ where: { id: String(req.params.id) } });
    if (!place) return res.status(404).json({ error: "Place not found" });
    if (place.contributorId !== req.userId) return res.status(403).json({ error: "You can only edit places you added" });
    res.json(await prisma.place.update({ where: { id: place.id }, data: body }));
  } catch (error) { next(error); }
});

app.delete("/api/places/:id", auth, async (req: AuthedRequest, res, next) => {
  try {
    const place = await prisma.place.findUnique({ where: { id: String(req.params.id) } });
    if (!place) return res.status(404).json({ error: "Place not found" });
    if (place.contributorId !== req.userId) return res.status(403).json({ error: "You can only delete places you added" });
    await prisma.place.delete({ where: { id: place.id } });
    await recalculateBadges(req.userId!);
    res.json({ ok: true });
  } catch (error) { next(error); }
});

app.post("/api/places/:id/like", auth, async (req: AuthedRequest, res, next) => {
  try {
    const place = await prisma.place.findUnique({ where: { id: String(req.params.id) } });
    if (!place) return res.status(404).json({ error: "Place not found" });
    if (place.contributorId === req.userId) return res.status(403).json({ error: "You cannot like your own recommendation" });
    await prisma.like.upsert({
      where: { userId_placeId: { userId: req.userId!, placeId: place.id } },
      update: {},
      create: { userId: req.userId!, placeId: place.id },
    });
    await recalculateBadges(place.contributorId);
    res.json({ liked: true, likes: await prisma.like.count({ where: { placeId: place.id } }) });
  } catch (error) { next(error); }
});

app.delete("/api/places/:id/like", auth, async (req: AuthedRequest, res, next) => {
  try {
    const place = await prisma.place.findUnique({ where: { id: String(req.params.id) } });
    if (!place) return res.status(404).json({ error: "Place not found" });
    await prisma.like.deleteMany({ where: { userId: req.userId, placeId: place.id } });
    await recalculateBadges(place.contributorId);
    res.json({ liked: false, likes: await prisma.like.count({ where: { placeId: place.id } }) });
  } catch (error) { next(error); }
});

async function listCollection(req: AuthedRequest, res: Response, model: "savedPlace" | "nextTrip", next: NextFunction) {
  try {
    const rows = model === "savedPlace"
      ? await prisma.savedPlace.findMany({ where: { userId: req.userId }, include: { place: { include: placeInclude } }, orderBy: { createdAt: "desc" } })
      : await prisma.nextTrip.findMany({ where: { userId: req.userId }, include: { place: { include: placeInclude } }, orderBy: { createdAt: "desc" } });
    res.json(rows.map((row) => row.place));
  } catch (error) { next(error); }
}

app.get("/api/saved-places", auth, (req: AuthedRequest, res, next) => listCollection(req, res, "savedPlace", next));
app.post("/api/saved-places/:placeId", auth, async (req: AuthedRequest, res, next) => {
  try {
    await prisma.savedPlace.upsert({ where: { userId_placeId: { userId: req.userId!, placeId: String(req.params.placeId) } }, update: {}, create: { userId: req.userId!, placeId: String(req.params.placeId) } });
    res.status(201).json({ saved: true });
  } catch (error) { next(error); }
});
app.delete("/api/saved-places/:placeId", auth, async (req: AuthedRequest, res, next) => {
  try { await prisma.savedPlace.deleteMany({ where: { userId: req.userId, placeId: String(req.params.placeId) } }); res.json({ saved: false }); } catch (error) { next(error); }
});

app.get("/api/next-trip", auth, (req: AuthedRequest, res, next) => listCollection(req, res, "nextTrip", next));
app.post("/api/next-trip/:placeId", auth, async (req: AuthedRequest, res, next) => {
  try {
    await prisma.nextTrip.upsert({ where: { userId_placeId: { userId: req.userId!, placeId: String(req.params.placeId) } }, update: {}, create: { userId: req.userId!, placeId: String(req.params.placeId) } });
    res.status(201).json({ inNextTrip: true });
  } catch (error) { next(error); }
});
app.delete("/api/next-trip/:placeId", auth, async (req: AuthedRequest, res, next) => {
  try { await prisma.nextTrip.deleteMany({ where: { userId: req.userId, placeId: String(req.params.placeId) } }); res.json({ inNextTrip: false }); } catch (error) { next(error); }
});

app.get("/api/users/:id", async (req, res, next) => {
  try {
    await recalculateBadges(String(req.params.id));
    const user = await prisma.user.findUnique({
      where: { id: String(req.params.id) },
      include: {
        places: { include: placeInclude, orderBy: { createdAt: "desc" } },
        badges: { include: { badge: true }, orderBy: { awardedAt: "desc" } },
      },
    });
    if (!user) return res.status(404).json({ error: "User not found" });
    const placeCount = user.places.length;
    const communityLove = await prisma.like.count({ where: { place: { contributorId: user.id }, userId: { not: user.id } } });
    const { passwordHash, email, ...safe } = user;
    res.json({ ...safe, placeCount, communityLove });
  } catch (error) { next(error); }
});

app.put("/api/users/me", auth, async (req: AuthedRequest, res, next) => {
  try {
    const body = z.object({ name: z.string().trim().min(2).max(80), bio: z.string().trim().max(300), city: z.string().trim().max(80), avatar: z.string().trim().url().optional().or(z.literal("")) }).parse(req.body);
    const user = await prisma.user.update({ where: { id: req.userId }, data: { ...body, avatar: body.avatar || null } });
    const { passwordHash, ...safe } = user;
    res.json(safe);
  } catch (error) { next(error); }
});

app.get("/api/users/:id/places", async (req, res, next) => {
  try {
    const places = await prisma.place.findMany({ where: { contributorId: String(req.params.id) }, include: placeInclude, orderBy: { createdAt: "desc" } });
    res.json(places);
  } catch (error) { next(error); }
});

app.get("/api/users/:id/badges", async (req, res, next) => {
  try {
    await recalculateBadges(String(req.params.id));
    const badges = await prisma.userBadge.findMany({ where: { userId: String(req.params.id) }, include: { badge: true } });
    res.json(badges);
  } catch (error) { next(error); }
});

app.get("/api/payments/me", auth, async (req: AuthedRequest, res, next) => {
  try {
    let payment = await prisma.payment.findFirst({ where: { userId: req.userId }, orderBy: { createdAt: "desc" } });
    if (!payment) {
      payment = await prisma.payment.create({ data: { userId: req.userId!, amount: 499, status: "UNPAID" } });
    }
    res.json(payment);
  } catch (error) { next(error); }
});

app.get("/api/payments/:id", auth, async (req: AuthedRequest, res, next) => {
  try {
    const payment = await prisma.payment.findUnique({ where: { id: String(req.params.id) } });
    if (!payment) return res.status(404).json({ error: "Payment not found" });
    if (payment.userId !== req.userId) return res.status(403).json({ error: "Forbidden" });
    res.json(payment);
  } catch (error) { next(error); }
});

app.post("/api/payments/:id/mock-pay", auth, async (req: AuthedRequest, res, next) => {
  try {
    const payment = await prisma.payment.findUnique({ where: { id: String(req.params.id) } });
    if (!payment) return res.status(404).json({ error: "Payment not found" });
    if (payment.userId !== req.userId) return res.status(403).json({ error: "Forbidden" });
    const updated = await prisma.payment.update({
      where: { id: payment.id },
      data: { status: "PAID", paymentMethod: "MOCK", paidAt: payment.paidAt || new Date() },
    });
    res.json(updated);
  } catch (error) { next(error); }
});

app.use((error: any, _req: Request, res: Response, _next: NextFunction) => {
  if (error?.name === "ZodError") {
    return res.status(400).json({ error: "Please check the submitted fields", details: error.issues });
  }
  console.error(error);
  res.status(500).json({ error: "Something went wrong" });
});

const port = Number(process.env.PORT) || 4000;
app.listen(port, () => console.log(`Walkstart API listening on http://localhost:${port}`));
