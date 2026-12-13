import type { Request, Response } from "express";
import { prisma } from "../config/prisma.js";
import { HttpError } from "../utils/http-error.js";
import { addSeatsSchema, ticketsSchema } from "../validators/schemas.js";

export async function bookEvent(req: Request, res: Response) {
  const eventId = Number(req.params.id);
  if (!Number.isInteger(eventId) || eventId <= 0) throw new HttpError(400, "Invalid event id");
  const { tickets } = ticketsSchema.parse(req.body);
  const userId = req.auth!.userId;

  const booking = await prisma.$transaction(async (tx) => {
    const event = await tx.event.findUnique({ where: { id: eventId } });
    if (!event) throw new HttpError(404, "Event not found");
    if (event.dateTime <= new Date()) throw new HttpError(400, "Cannot book a past event");
    if (tickets > event.availableSeats) throw new HttpError(400, "Not enough seats available");

    const seatUpdate = await tx.event.updateMany({
      where: { id: eventId, availableSeats: { gte: tickets } },
      data: { availableSeats: { decrement: tickets } },
    });
    if (seatUpdate.count !== 1) throw new HttpError(409, "Not enough seats available");

    const totalPrice = Number(event.ticketPrice) * tickets;
    return tx.booking.create({
      data: {
        userId,
        eventId,
        tickets,
        totalPrice,
        status: "CONFIRMED",
      },
      include: { event: true },
    });
  });

  res.status(201).json({ message: "Booking confirmed", booking });
}

export async function addSeats(req: Request, res: Response) {
  const eventId = Number(req.params.id);
  if (!Number.isInteger(eventId) || eventId <= 0) throw new HttpError(400, "Invalid event id");
  const { seats } = addSeatsSchema.parse(req.body);

  const event = await prisma.$transaction(async (tx) => {
    const current = await tx.event.findUnique({ where: { id: eventId } });
    if (!current) throw new HttpError(404, "Event not found");
    if (current.dateTime <= new Date()) throw new HttpError(400, "Cannot add seats to a past event");

    return tx.event.update({
      where: { id: eventId },
      data: {
        totalSeats: { increment: seats },
        availableSeats: { increment: seats },
      },
    });
  });

  res.json({ message: "Seats added successfully", event });
}

export async function myBookings(req: Request, res: Response) {
  const bookings = await prisma.booking.findMany({
    where: { userId: req.auth!.userId },
    include: { event: true },
    orderBy: { bookedAt: "desc" },
  });
  res.json({ bookings });
}

export async function cancelBooking(req: Request, res: Response) {
  const bookingId = Number(req.params.id);
  if (!Number.isInteger(bookingId) || bookingId <= 0) throw new HttpError(400, "Invalid booking id");
  const userId = req.auth!.userId;

  const result = await prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findFirst({
      where: { id: bookingId, userId },
      include: { event: true },
    });
    if (!booking) throw new HttpError(404, "Booking not found");
    if (booking.status === "CANCELLED") throw new HttpError(409, "Booking is already cancelled");
    if (booking.event.dateTime <= new Date()) {
      throw new HttpError(400, "Bookings cannot be cancelled after the event starts");
    }

    const changed = await tx.booking.updateMany({
      where: { id: bookingId, userId, status: "CONFIRMED" },
      data: { status: "CANCELLED", cancelledAt: new Date() },
    });
    if (changed.count !== 1) throw new HttpError(409, "Booking is already cancelled");

    await tx.event.update({
      where: { id: booking.eventId },
      data: { availableSeats: { increment: booking.tickets } },
    });

    return tx.booking.findUnique({ where: { id: bookingId } });
  });

  res.json({ message: "Booking cancelled successfully", booking: result });
}
