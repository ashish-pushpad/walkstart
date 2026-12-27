import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";

const envCandidates = [
  path.resolve(__dirname, "../../.env"),
  path.resolve(__dirname, "../../../.env"),
];
for (const envPath of envCandidates) {
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath });
    break;
  }
}
dotenv.config();

export const env = {
  port: Number(process.env.PORT) || 4000,
  webOrigin: process.env.WEB_ORIGIN || "http://localhost:5173",
  jwtSecret: process.env.JWT_SECRET || "walkstart-development-secret",
  googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY?.trim() || undefined,
};
