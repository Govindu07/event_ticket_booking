import { app } from "./app.js";
import { prisma } from "./config/prisma.js";

const port = Number(process.env.PORT || 3000);

const server = app.listen(port, () => {
  console.log(`Ticket Booking API listening on port ${port}`);
});

async function shutdown() {
  server.close();
  await prisma.$disconnect();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());
