import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import bcrypt from "bcrypt";
import { app } from "../src/app.js";
import { prisma } from "../src/config/prisma.js";

const suffix = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
const userEmail = `ticket-user-${suffix}@example.test`;
const adminEmail = `ticket-admin-${suffix}@example.test`;
let userToken = "";
let adminToken = "";
let userId = 0;
let adminId = 0;
let eventId = 0;
let bookingId = 0;

const futureDate = () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

describe("Ticket Booking API integration", () => {
  beforeAll(async () => {
    const userPassword = await bcrypt.hash("Password123!", 10);
    const user = await prisma.user.create({
      data: { name: "Test User", email: userEmail, password: userPassword },
    });
    userId = user.id;

    const admin = await prisma.user.create({
      data: {
        name: "Test Admin",
        email: adminEmail,
        password: userPassword,
        role: "ADMIN",
      },
    });
    adminId = admin.id;

    const userLogin = await request(app).post("/api/auth/login").send({
      email: userEmail,
      password: "Password123!",
    });
    userToken = userLogin.body.token;

    const adminLogin = await request(app).post("/api/auth/login").send({
      email: adminEmail,
      password: "Password123!",
    });
    adminToken = adminLogin.body.token;
  });

  afterAll(async () => {
    if (bookingId) await prisma.booking.deleteMany({ where: { id: bookingId } });
    if (eventId) await prisma.event.deleteMany({ where: { id: eventId } });
    await prisma.user.deleteMany({ where: { id: { in: [userId, adminId] } } });
    await prisma.$disconnect();
  });

  it("registers a user and rejects duplicate email", async () => {
    const email = `register-${suffix}@example.test`;
    const payload = { name: "New User", email, password: "Password123!" };

    const first = await request(app).post("/api/auth/register").send(payload);
    expect(first.status).toBe(201);
    expect(first.body.user.email).toBe(email);

    const duplicate = await request(app).post("/api/auth/register").send(payload);
    expect(duplicate.status).toBe(409);
    await prisma.user.deleteMany({ where: { email } });
  });

  it("requires authentication and admin role for event creation", async () => {
    const payload = {
      eventCode: `EV-${suffix}`,
      name: "Test Concert",
      venue: "Test Arena",
      category: "Music",
      dateTime: futureDate().toISOString(),
      ticketPrice: 500,
      totalSeats: 5,
    };

    expect((await request(app).post("/api/events").send(payload)).status).toBe(401);
    expect((await request(app).post("/api/events").set("Authorization", `Bearer ${userToken}`).send(payload)).status).toBe(403);

    const created = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(payload);

    expect(created.status).toBe(201);
    eventId = created.body.event.id;
    expect(created.body.event.availableSeats).toBe(5);
  });

  it("rejects duplicate event codes", async () => {
    const event = await prisma.event.findUniqueOrThrow({ where: { id: eventId } });
    const response = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        eventCode: event.eventCode,
        name: "Duplicate Event",
        venue: "Another Venue",
        category: "Music",
        dateTime: futureDate().toISOString(),
        ticketPrice: 100,
        totalSeats: 10,
      });
    expect(response.status).toBe(409);
  });

  it("rejects invalid and oversized ticket counts without changing seats", async () => {
    const before = await prisma.event.findUniqueOrThrow({ where: { id: eventId } });

    const invalid = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 0 });
    expect(invalid.status).toBe(400);

    const tooMany = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 6 });
    expect(tooMany.status).toBe(400);

    const after = await prisma.event.findUniqueOrThrow({ where: { id: eventId } });
    expect(after.availableSeats).toBe(before.availableSeats);
  });

  it("books tickets and preserves the total-price snapshot", async () => {
    const response = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set("Authorization", `Bearer ${userToken}`)
      .send({ tickets: 2 });

    expect(response.status).toBe(201);
    bookingId = response.body.booking.id;
    expect(Number(response.body.booking.totalPrice)).toBe(1000);

    const event = await prisma.event.findUniqueOrThrow({ where: { id: eventId } });
    expect(event.availableSeats).toBe(3);
  });

  it("lists only the authenticated user's bookings", async () => {
    const response = await request(app)
      .get("/api/bookings/me")
      .set("Authorization", `Bearer ${userToken}`);

    expect(response.status).toBe(200);
    expect(response.body.bookings.some((booking: { id: number }) => booking.id === bookingId)).toBe(true);
  });

  it("cancels a booking once and restores seats", async () => {
    const response = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set("Authorization", `Bearer ${userToken}`);

    expect(response.status).toBe(200);
    expect(response.body.booking.status).toBe("CANCELLED");

    const event = await prisma.event.findUniqueOrThrow({ where: { id: eventId } });
    expect(event.availableSeats).toBe(5);

    const duplicate = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set("Authorization", `Bearer ${userToken}`);
    expect(duplicate.status).toBe(409);
  });

  it("supports event search", async () => {
    const response = await request(app).get("/api/events/search").query({ q: "Test Concert" });
    expect(response.status).toBe(200);
    expect(response.body.events.some((event: { id: number }) => event.id === eventId)).toBe(true);
  });
});
