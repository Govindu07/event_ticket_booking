import { Router } from "express";
import {
  bookEvent,
  cancelBooking,
  myBookings,
} from "../controllers/bookings.controller.js";
import { authenticate } from "../middleware/auth.js";
import { asyncHandler } from "../utils/async-handler.js";

const router = Router();
router.use(authenticate);
router.get("/me", asyncHandler(myBookings));
router.post("/:id/cancel", asyncHandler(cancelBooking));
export default router;
