import Appointment from "../models/appointment.js";
import Doctor from "../models/doctor.js";

function validDate(date) {
  if (typeof date !== "string") return false;
  const match = date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsedDate = new Date(Date.UTC(year, month - 1, day));
  return parsedDate.getUTCFullYear() === year && parsedDate.getUTCMonth() === month - 1 && parsedDate.getUTCDate() === day;
}

function validTime(time) {
  return typeof time === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time);
}

export async function getAppointments(req, res) {
  try {
    const appointments = await Appointment.find({ userId: req.user._id }).sort({ createdAt: -1 });
    return res.status(200).json(appointments);
  } catch (error) {
    console.error("Get appointments error:", error.message);
    return res.status(500).json({ message: "Failed to fetch appointments" });
  }
}

export async function createAppointment(req, res) {
  try {
    const { doctor, specialty, date, time, reason = "" } = req.body;
    if (!validDate(date)) return res.status(400).json({ message: "Invalid appointment date." });
    if (!validTime(time)) return res.status(400).json({ message: "Invalid appointment time." });

    const [year, month, day] = date.split("-").map(Number);
    const appointmentDay = new Date(year, month - 1, day);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (appointmentDay < today) return res.status(400).json({ message: "Appointment date cannot be in the past." });

    if (typeof doctor !== "string" || !doctor.trim() || doctor.length > 120 ||
        typeof specialty !== "string" || !specialty.trim() || specialty.length > 120) {
      return res.status(400).json({ message: "Please provide a valid doctor and specialty." });
    }
    if (typeof reason !== "string" || reason.length > 500) return res.status(400).json({ message: "Appointment reason must be 500 characters or fewer." });

    const selectedDoctor = await Doctor.findOne({
      name: doctor.trim(),
      specialty: specialty.trim(),
      active: true,
    }).select("name specialty");
    if (!selectedDoctor) {
      return res.status(400).json({ message: "Please choose a provider from the current directory." });
    }

    const appointment = await Appointment.create({
      userId: req.user._id,
      patientName: req.user.fullName,
      patientEmail: req.user.email,
      doctor: selectedDoctor.name,
      specialty: selectedDoctor.specialty,
      date,
      time,
      reason: reason.trim(),
      status: "Upcoming",
    });
    return res.status(201).json({ message: "Appointment created successfully", appointment });
  } catch (error) {
    console.error("Create appointment error:", error.message);
    return res.status(500).json({ message: "Failed to create appointment" });
  }
}

export async function cancelAppointment(req, res) {
  try {
    const appointment = await Appointment.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { status: "Cancelled" },
      { new: true, runValidators: true }
    );
    if (!appointment) return res.status(404).json({ message: "Appointment not found." });
    return res.status(200).json({ message: "Appointment cancelled successfully", appointment });
  } catch (error) {
    console.error("Cancel appointment error:", error.message);
    return res.status(400).json({ message: "Unable to cancel appointment. Check the appointment ID." });
  }
}
