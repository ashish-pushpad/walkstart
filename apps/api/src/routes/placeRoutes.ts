import { Router } from "express";
import { create, details, like, list, nearby, remove, unlike, update } from "../controllers/placeController";
import { optionalAuth, requireAuth } from "../middleware/auth";

const router = Router();

router.get("/", list);
router.post("/nearby", nearby);
router.post("/", requireAuth, create);
router.get("/:id", optionalAuth, details);
router.put("/:id", requireAuth, update);
router.delete("/:id", requireAuth, remove);
router.post("/:id/like", requireAuth, like);
router.delete("/:id/like", requireAuth, unlike);

export default router;
