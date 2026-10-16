import Doctor from "../models/doctor.js";

const demoDoctors = [
  {
    name: "Dr. Rahul Mehta",
    specialty: "Cardiologist",
    location: "Pune, Maharashtra",
    clinicName: "MediGuide Demo Clinic",
    isDemo: true,
    active: true,
  },
  {
    name: "Dr. Anjali Sharma",
    specialty: "Dermatologist",
    location: "Pune, Maharashtra",
    clinicName: "MediGuide Demo Clinic",
    isDemo: true,
    active: true,
  },
  {
    name: "Dr. Vivek Kapoor",
    specialty: "Orthopedic Surgeon",
    location: "Pune, Maharashtra",
    clinicName: "MediGuide Demo Clinic",
    isDemo: true,
    active: true,
  },
  {
    name: "Dr. Neha Patel",
    specialty: "Endocrinologist",
    location: "Pune, Maharashtra",
    clinicName: "MediGuide Demo Clinic",
    isDemo: true,
    active: true,
  },
];

export async function seedDemoDoctors() {
  await Promise.all(
    demoDoctors.map(({ name, ...fields }) =>
      Doctor.updateOne(
        { name, isDemo: true },
        { $setOnInsert: { name, ...fields } },
        { upsert: true }
      )
    )
  );
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function getDoctors(req, res) {
  try {
    const filters = { active: true };
    for (const field of ["name", "specialty", "location"]) {
      const value = req.query[field];
      if (typeof value === "string" && value.trim()) {
        filters[field] = { $regex: escapeRegex(value.trim().slice(0, 80)), $options: "i" };
      }
    }

    const doctors = await Doctor.find(filters)
      .select("name specialty location clinicName isDemo")
      .sort({ specialty: 1, name: 1 })
      .limit(50)
      .lean();

    return res.status(200).json(doctors);
  } catch (error) {
    console.error("Get doctors error:", error.message);
    return res.status(500).json({ message: "Failed to fetch doctors." });
  }
}
