import { Router } from "express";
import {
  createEvent,
  deleteEvent,
  getEvent,
  listEvents,
  searchEvents,
  updateEvent,
} from "../controllers/events.controller.js";
import { addSeats } from "../controllers/bookings.controller.js";
import { authenticate, requireAdmin } from "../middleware/auth.js";
import { asyncHandler } from "../utils/async-handler.js";

const router = Router();

router.get("/", asyncHandler(listEvents));
router.get("/search", asyncHandler(searchEvents));
router.get("/:id", asyncHandler(getEvent));

router.post("/", authenticate, requireAdmin, asyncHandler(createEvent));
router.put("/:id", authenticate, requireAdmin, asyncHandler(updateEvent));
router.delete("/:id", authenticate, requireAdmin, asyncHandler(deleteEvent));
router.post("/:id/add-seats", authenticate, requireAdmin, asyncHandler(addSeats));

export default router;
