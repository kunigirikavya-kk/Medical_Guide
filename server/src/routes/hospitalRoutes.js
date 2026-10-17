import express from "express";
import rateLimit from "express-rate-limit";
import { getGoogleHospitalPhoto, searchHospitals } from "../controllers/hospitals.js";

const router = express.Router();
const hospitalSearchLimiter = rateLimit({ windowMs: 60 * 1000, limit: 5, standardHeaders: "draft-8", legacyHeaders: false, message: { message: "Too many hospital searches. Please wait a minute and try again." } });

router.get("/search", hospitalSearchLimiter, searchHospitals);
router.get("/photo", hospitalSearchLimiter, getGoogleHospitalPhoto);

export default router;
