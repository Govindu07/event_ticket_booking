import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.email().trim().toLowerCase(),
  password: z.string().min(8).max(72),
});

export const loginSchema = z.object({
  email: z.email().trim().toLowerCase(),
  password: z.string().min(1),
});

export const eventSchema = z.object({
  eventCode: z.string().trim().min(2).max(30),
  name: z.string().trim().min(2).max(150),
  venue: z.string().trim().min(2).max(200),
  category: z.string().trim().min(2).max(80),
  dateTime: z.coerce.date(),
  ticketPrice: z.coerce.number().positive(),
  totalSeats: z.number().int().positive(),
});

export const updateEventSchema = eventSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  "At least one field must be supplied",
);

export const ticketsSchema = z.object({
  tickets: z.number().int().min(1),
});

export const addSeatsSchema = z.object({
  seats: z.number().int().min(1),
});

export const eventSearchSchema = z.object({
  q: z.string().trim().optional(),
  category: z.string().trim().optional(),
  date: z.coerce.date().optional(),
});
