import { Router } from "express";
import { reverseGeocodeLocation } from "../controllers/mapsController";
import { requireAuth } from "../middleware/auth";

const router = Router();

router.post("/reverse-geocode", requireAuth, reverseGeocodeLocation);

export default router;
