import { Router } from "express";
import { badges, places, profile, updateCurrentProfile } from "../controllers/userController";
import { requireAuth } from "../middleware/auth";

const router = Router();

router.put("/me", requireAuth, updateCurrentProfile);
router.get("/:id/places", places);
router.get("/:id/badges", badges);
router.get("/:id", profile);

export default router;
