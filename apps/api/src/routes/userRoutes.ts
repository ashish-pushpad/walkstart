import { Router } from "express";
import { badges, community, places, profile, updateCurrentProfile } from "../controllers/userController";
import { requireAuth } from "../middleware/auth";

const router = Router();

router.get("/community", community);
router.put("/me", requireAuth, updateCurrentProfile);
router.get("/:id/places", places);
router.get("/:id/badges", badges);
router.get("/:id", profile);

export default router;
