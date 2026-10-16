import express from "express";
import { getHospitalPhoto, searchHospitals } from "../controllers/hospitals.js";

const router = express.Router();

router.get("/", searchHospitals);
router.get("/photo", getHospitalPhoto);

export default router;
