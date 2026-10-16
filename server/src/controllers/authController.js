import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";

const COOKIE_NAME = "mediguide_session";
const SESSION_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function cookieOptions() {
  return { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: SESSION_AGE_MS };
}

function createSession(res, user) {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) throw new Error("JWT_SECRET must be configured with at least 32 characters.");
  const token = jwt.sign({ sub: user._id.toString() }, secret, { expiresIn: "7d" });
  res.cookie(COOKIE_NAME, token, cookieOptions());
}

function publicUser(user) {
  return {
    id: user._id.toString(), fullName: user.fullName, email: user.email, role: user.role,
    phone: user.phone || "", city: user.city || "", state: user.state || "",
  };
}

function validEmail(email) {
  return typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

export async function register(req, res) {
  try {
    const fullName = typeof req.body.fullName === "string" ? req.body.fullName.trim() : "";
    const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = req.body.password;

    if (fullName.length < 2 || fullName.length > 80) return res.status(400).json({ message: "Please enter a name between 2 and 80 characters." });
    if (!validEmail(email)) return res.status(400).json({ message: "Enter a valid email address." });
    if (typeof password !== "string" || password.length < 8 || password.length > 72) return res.status(400).json({ message: "Password must be between 8 and 72 characters." });
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) return res.status(500).json({ message: "Authentication is not configured. Set JWT_SECRET to a random value of at least 32 characters." });

    const existing = await User.findOne({ email }).select("_id");
    if (existing) return res.status(409).json({ message: "An account with this email already exists. Try signing in instead." });

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({ fullName, email, passwordHash, role: "patient" });
    createSession(res, user);
    return res.status(201).json({ message: "Account created successfully.", user: publicUser(user) });
  } catch (error) {
    if (error?.code === 11000) return res.status(409).json({ message: "An account with this email already exists. Try signing in instead." });
    console.error("Registration failed:", error.message);
    return res.status(500).json({ message: "We could not create your account. Please try again." });
  }
}

export async function login(req, res) {
  try {
    const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = req.body.password;
    if (!validEmail(email) || typeof password !== "string" || password.length === 0 || password.length > 72) return res.status(400).json({ message: "Enter a valid email address and password." });

    const user = await User.findOne({ email }).select("+passwordHash");
    const passwordMatches = user ? await bcrypt.compare(password, user.passwordHash) : false;
    if (!passwordMatches) return res.status(401).json({ message: "Email or password is incorrect." });

    createSession(res, user);
    return res.status(200).json({ message: "Signed in successfully.", user: publicUser(user) });
  } catch (error) {
    console.error("Login failed:", error.message);
    return res.status(500).json({ message: "We could not sign you in. Please try again." });
  }
}

export async function currentUser(req, res) {
  return res.status(200).json({ user: publicUser(req.user) });
}

export async function updateProfile(req, res) {
  const fullName = typeof req.body.fullName === "string" ? req.body.fullName.trim() : "";
  const phone = typeof req.body.phone === "string" ? req.body.phone.trim() : "";
  const city = typeof req.body.city === "string" ? req.body.city.trim() : "";
  const state = typeof req.body.state === "string" ? req.body.state.trim() : "";

  if (fullName.length < 2 || fullName.length > 80) return res.status(400).json({ message: "Name must be between 2 and 80 characters." });
  if (phone.length > 20 || city.length > 80 || state.length > 80) return res.status(400).json({ message: "One or more profile fields are too long." });
  if (phone && !/^[+()\d\s.-]{7,20}$/.test(phone)) return res.status(400).json({ message: "Enter a valid phone number or leave it blank." });

  try {
    req.user.fullName = fullName;
    req.user.phone = phone;
    req.user.city = city;
    req.user.state = state;
    await req.user.save();
    return res.status(200).json({ message: "Profile updated successfully.", user: publicUser(req.user) });
  } catch (error) {
    console.error("Profile update failed:", error.message);
    return res.status(500).json({ message: "We could not save your profile. Please try again." });
  }
}

export function logout(_req, res) {
  res.clearCookie(COOKIE_NAME, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/" });
  return res.status(200).json({ message: "Signed out successfully." });
}
