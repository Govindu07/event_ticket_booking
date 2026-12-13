import { Router } from "express";
import authRoutes from "./auth.routes.js";
import eventRoutes from "./events.routes.js";
import bookingRoutes from "./bookings.routes.js";
import { authenticate } from "../middleware/auth.js";
import { asyncHandler } from "../utils/async-handler.js";
import { bookEvent } from "../controllers/bookings.controller.js";

const router = Router();
router.use("/auth", authRoutes);
router.use("/events", eventRoutes);
router.post("/events/:id/book", authenticate, asyncHandler(bookEvent));
router.use("/bookings", bookingRoutes);
export default router;
