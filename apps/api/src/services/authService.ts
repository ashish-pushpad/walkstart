import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { prisma } from "../database/prisma";
import { ApiError } from "../utils/apiError";
import { recalculateBadges } from "./badgeService";
import type { z } from "zod";
import type { loginSchema, registerSchema } from "../validators/authValidators";

type RegisterInput = z.infer<typeof registerSchema>;
type LoginInput = z.infer<typeof loginSchema>;

function signToken(userId: string) {
  return jwt.sign({ userId }, env.jwtSecret, { expiresIn: "7d" });
}

export async function registerUser(input: RegisterInput) {
  if (await prisma.user.findUnique({ where: { email: input.email } })) {
    throw new ApiError(409, "An account with this email already exists");
  }
  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      city: input.city || "",
      passwordHash: await bcrypt.hash(input.password, 12),
    },
  });
  await recalculateBadges(user.id);
  return {
    token: signToken(user.id),
    user: { id: user.id, name: user.name, email: user.email, city: user.city, avatar: user.avatar },
  };
}

export async function loginUser(input: LoginInput) {
  const user = await prisma.user.findUnique({ where: { email: input.email.toLowerCase() } });
  if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
    throw new ApiError(401, "Invalid email or password");
  }
  return {
    token: signToken(user.id),
    user: { id: user.id, name: user.name, email: user.email, city: user.city, avatar: user.avatar },
  };
}

export async function getCurrentUser(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new ApiError(404, "User not found");
  const {
    passwordHash, latitude, longitude, accuracy, formattedAddress,
    locationCity, state, country, postalCode, ...safe
  } = user;
  return safe;
}
