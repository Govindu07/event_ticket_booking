import type { Request, Response } from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { prisma } from "../config/prisma.js";
import { HttpError } from "../utils/http-error.js";
import { loginSchema, registerSchema } from "../validators/schemas.js";

function createToken(user: { id: number; email: string; role: "USER" | "ADMIN" }) {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is missing from the environment");
  return jwt.sign(
    { email: user.email, role: user.role },
    secret,
    { subject: String(user.id), expiresIn: "1d" },
  );
}

export async function register(req: Request, res: Response) {
  const input = registerSchema.parse(req.body);
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) throw new HttpError(409, "Email is already registered");

  const password = await bcrypt.hash(input.password, 12);
  const user = await prisma.user.create({
    data: { name: input.name, email: input.email, password },
    select: { id: true, name: true, email: true, role: true, createdAt: true },
  });

  res.status(201).json({ message: "Registration successful", user });
}

export async function login(req: Request, res: Response) {
  const input = loginSchema.parse(req.body);
  const user = await prisma.user.findUnique({ where: { email: input.email } });

  if (!user || !(await bcrypt.compare(input.password, user.password))) {
    throw new HttpError(401, "Invalid email or password");
  }

  res.status(200).json({
    message: "Login successful",
    token: createToken(user),
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  });
}
