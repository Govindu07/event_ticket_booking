import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { HttpError } from "../utils/http-error.js";

type TokenPayload = {
  sub: string;
  email: string;
  role: "USER" | "ADMIN";
};

export const authenticate: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    next(new HttpError(401, "Authentication token is required"));
    return;
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    next(new Error("JWT_SECRET is missing from the environment"));
    return;
  }

  try {
    const payload = jwt.verify(header.slice(7), secret) as TokenPayload;
    const userId = Number(payload.sub);
    if (!Number.isInteger(userId) || userId <= 0) {
      throw new Error("Invalid token subject");
    }

    req.auth = {
      userId,
      email: payload.email,
      role: payload.role,
    };
    next();
  } catch {
    next(new HttpError(401, "Invalid or expired authentication token"));
  }
};

export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (req.auth?.role !== "ADMIN") {
    next(new HttpError(403, "Administrator access is required"));
    return;
  }
  next();
};
