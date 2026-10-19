import express from "express";
import rateLimit from "express-rate-limit";
import { currentUser, login, logout, register, updateProfile } from "../controllers/authController.js";
import { requireAuth } from "../middleware/requireAuth.js";

const router = express.Router();
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many sign-in attempts. Please wait 15 minutes and try again." },
});

router.post("/register", authLimiter, register);
router.post("/login", authLimiter, login);
router.get("/me", requireAuth, currentUser);
router.patch("/profile", requireAuth, updateProfile);
router.post("/logout", logout);

export default router;
