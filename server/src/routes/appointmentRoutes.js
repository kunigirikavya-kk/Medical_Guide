import express from "express";
import { getAppointments, createAppointment, cancelAppointment } from "../controllers/appointments.js";
import { requireAuth } from "../middleware/requireAuth.js";

const router = express.Router();
router.use(requireAuth);
router.get("/", getAppointments);
router.post("/", createAppointment);
router.patch("/:id/cancel", cancelAppointment);

export default router;
