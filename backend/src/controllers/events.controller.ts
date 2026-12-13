
import type { Request, Response } from "express";
import { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../config/prisma.js";
import { HttpError } from "../utils/http-error.js";
import {
  eventSchema,
  eventSearchSchema,
  updateEventSchema,
} from "../validators/schemas.js";

export async function createEvent(req: Request, res: Response) {
  const input = eventSchema.parse(req.body);

  if (input.dateTime <= new Date()) {
    throw new HttpError(400, "Event date must be in the future");
  }

  const event = await prisma.event.create({
    data: {
      ...input,
      availableSeats: input.totalSeats,
    },
  });

  res.status(201).json({
    message: "Event created successfully",
    event,
  });
}

export async function listEvents(_req: Request, res: Response) {
  const events = await prisma.event.findMany({
    where: {
      dateTime: { gt: new Date() },
    },
    orderBy: {
      dateTime: "asc",
    },
  });

  res.json({ events });
}

export async function searchEvents(req: Request, res: Response) {
  const filters = eventSearchSchema.parse(req.query);

  const events = await prisma.event.findMany({
    where: {
      ...(filters.q
        ? {
            OR: [
              { name: { contains: filters.q } },
              { venue: { contains: filters.q } },
              { eventCode: { contains: filters.q } },
            ],
          }
        : {}),

      ...(filters.category
        ? { category: { equals: filters.category } }
        : {}),

      ...(filters.date
        ? {
            dateTime: {
              gte: new Date(
                filters.date.getFullYear(),
                filters.date.getMonth(),
                filters.date.getDate(),
                0, 0, 0, 0,
              ),
              lt: new Date(
                filters.date.getFullYear(),
                filters.date.getMonth(),
                filters.date.getDate() + 1,
                0, 0, 0, 0,
              ),
            },
          }
        : {}),
    },

    orderBy: {
      dateTime: "asc",
    },
  });

  res.json({ events });
}

export async function getEvent(req: Request, res: Response) {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    throw new HttpError(400, "Invalid event id");
  }

  const event = await prisma.event.findUnique({
    where: { id },
  });

  if (!event) {
    throw new HttpError(404, "Event not found");
  }

  res.json({ event });
}

export async function updateEvent(req: Request, res: Response) {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    throw new HttpError(400, "Invalid event id");
  }

  const input = updateEventSchema.parse(req.body);

  const current = await prisma.event.findUnique({
    where: { id },
  });

  if (!current) {
    throw new HttpError(404, "Event not found");
  }

  if (input.dateTime !== undefined && input.dateTime <= new Date()) {
    throw new HttpError(400, "Event date must be in the future");
  }

  const bookedSeats = current.totalSeats - current.availableSeats;

  if (
    input.totalSeats !== undefined &&
    input.totalSeats < bookedSeats
  ) {
    throw new HttpError(
      400,
      "Total seats cannot be less than already booked seats",
    );
  }

  // Build update data using only defined properties.
  const data: Prisma.EventUpdateInput = {};

  if (input.eventCode !== undefined) {
    data.eventCode = input.eventCode;
  }

  if (input.name !== undefined) {
    data.name = input.name;
  }

  if (input.venue !== undefined) {
    data.venue = input.venue;
  }

  if (input.category !== undefined) {
    data.category = input.category;
  }

  if (input.dateTime !== undefined) {
    data.dateTime = input.dateTime;
  }

  if (input.ticketPrice !== undefined) {
    data.ticketPrice = input.ticketPrice;
  }

  if (input.totalSeats !== undefined) {
    data.totalSeats = input.totalSeats;
    data.availableSeats = input.totalSeats - bookedSeats;
  }

  const event = await prisma.event.update({
    where: { id },
    data,
  });

  res.json({
    message: "Event updated successfully",
    event,
  });
}

export async function deleteEvent(req: Request, res: Response) {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    throw new HttpError(400, "Invalid event id");
  }

  const event = await prisma.event.findUnique({
    where: { id },
  });

  if (!event) {
    throw new HttpError(404, "Event not found");
  }

  if (event.totalSeats !== event.availableSeats) {
    throw new HttpError(
      409,
      "Cannot delete an event that has bookings",
    );
  }

  await prisma.event.delete({
    where: { id },
  });

  res.json({
    message: "Event deleted successfully",
  });
}
