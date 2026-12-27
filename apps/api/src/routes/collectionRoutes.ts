import { Router } from "express";
import { addToTrip, nextTrip, removeFromTrip, save, savedPlaces, unsave } from "../controllers/collectionController";
import { requireAuth } from "../middleware/auth";

export const savedPlacesRouter = Router();
savedPlacesRouter.use(requireAuth);
savedPlacesRouter.get("/", savedPlaces);
savedPlacesRouter.post("/:placeId", save);
savedPlacesRouter.delete("/:placeId", unsave);

export const nextTripRouter = Router();
nextTripRouter.use(requireAuth);
nextTripRouter.get("/", nextTrip);
nextTripRouter.post("/:placeId", addToTrip);
nextTripRouter.delete("/:placeId", removeFromTrip);
