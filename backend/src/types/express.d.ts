export {};

declare global {
  namespace Express {
    interface Request {
      auth?: {
        userId: number;
        email: string;
        role: "USER" | "ADMIN";
      };
    }
  }
}
