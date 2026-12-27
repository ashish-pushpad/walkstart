import { Router } from "express";
import { autocomplete, placeDetails } from "../controllers/mapsController";
import { requireAuth } from "../middleware/auth";

const router = Router();

router.get("/autocomplete", requireAuth, autocomplete);
router.get("/place/:placeId", requireAuth, placeDetails);

export default router;
