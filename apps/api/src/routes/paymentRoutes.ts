import { Router } from "express";
import { current, details, mockPay } from "../controllers/paymentController";
import { requireAuth } from "../middleware/auth";

const router = Router();
router.use(requireAuth);

router.get("/me", current);
router.get("/:id", details);
router.post("/:id/mock-pay", mockPay);

export default router;
