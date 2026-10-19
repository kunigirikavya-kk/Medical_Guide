import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";
import path from "node:path";
import { fileURLToPath } from "node:url";

import chatRoutes from "./routes/chatRoutes.js";
import appointmentRoutes from "./routes/appointmentRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import doctorRoutes from "./routes/doctorRoutes.js";
import hospitalRoutes from "./routes/hospitalRoutes.js";
import { seedDemoDoctors } from "./controllers/doctors.js";

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));

// Load the .env file from the project root.
dotenv.config({ path: path.resolve(currentDirectory, "../../.env") });

const app = express();
const port = process.env.PORT || 5000;
const clientOrigin = process.env.CLIENT_ORIGIN || "http://localhost:5173";

app.use(cors({ origin: clientOrigin, credentials: true }));
app.use(express.json({ limit: "10kb" }));
app.use(cookieParser());

app.use("/api", chatRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/doctors", doctorRoutes);
app.use("/api/hospitals", hospitalRoutes);

app.get(["/health", "/api/health"], (_req, res) => {
  res.status(200).json({
    status: "ok",
    service: "MediGuide API",
    database: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
  });
});

async function startServer() {
  try {
    const mongoUri = process.env.MONGODB_URI?.trim();
    if (!mongoUri) throw new Error("MONGODB_URI is missing from the root .env file.");
    if (!mongoUri.startsWith("mongodb://") && !mongoUri.startsWith("mongodb+srv://")) {
      throw new Error("Invalid MongoDB URI format. It must start with mongodb:// or mongodb+srv://.");
    }
    if (/\s/.test(mongoUri)) throw new Error("MONGODB_URI contains whitespace. Check your .env file.");

    await mongoose.connect(mongoUri);
    await seedDemoDoctors();
    console.log("MongoDB connected successfully");
    app.listen(port, () => console.log(`MediGuide API listening on http://localhost:${port}`));
  } catch (error) {
    console.error("Failed to start MediGuide API:", error.message);
    process.exit(1);
  }
}

startServer();
