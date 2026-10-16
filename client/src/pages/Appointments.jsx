/**
 * Authenticated appointments page.
 * Appointments are stored in MongoDB and scoped to the signed-in user by the API.
 */

import React, { useCallback, useEffect, useState } from "react";
import { cancelAppointment as cancelAppointmentApi, createAppointment, getAppointments, getDoctors } from "../api.js";
import "./Appointments.css";

function getToday() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDate(date) {
  return new Date(date + "T00:00:00").toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

function formatTime(time) {
  const [hours, minutes] = time.split(":");
  const date = new Date();
  date.setHours(Number(hours), Number(minutes), 0, 0);
  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true
  });
}

function getAppointmentId(appointment) {
  return appointment._id || appointment.id;
}

export default function Appointments() {
  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [doctorsLoading, setDoctorsLoading] = useState(true);
  const [doctorSearch, setDoctorSearch] = useState("");
  const [activeTab, setActiveTab] = useState("Upcoming");
  const [showForm, setShowForm] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [cancellingId, setCancellingId] = useState(null);
  const [form, setForm] = useState({
    doctor: "",
    date: "",
    time: "",
    reason: ""
  });

  const today = getToday();

  const loadAppointments = useCallback(async () => {
    setLoading(true);
    try {
      const result = await getAppointments();
      setAppointments(Array.isArray(result) ? result : []);
      setMessage("");
    } catch (error) {
      setMessage(error.status === 401
        ? "Your session has expired. Please log in again."
        : error.message || "Unable to load appointments. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  useEffect(() => {
    let active = true;
    getDoctors()
      .then((result) => {
        if (active) setDoctors(Array.isArray(result) ? result : []);
      })
      .catch((error) => {
        if (active) setMessage(error.message || "Unable to load the demo provider directory.");
      })
      .finally(() => {
        if (active) setDoctorsLoading(false);
      });
    return () => { active = false; };
  }, []);

  const visibleAppointments = appointments.filter((appointment) => {
    const isPastDate = appointment.date < today;
    if (activeTab === "Upcoming") {
      return appointment.status === "Upcoming" && !isPastDate;
    }
    return appointment.status === "Completed" ||
      appointment.status === "Cancelled" ||
      isPastDate;
  }).sort((a, b) => {
    const first = `${a.date} ${a.time}`;
    const second = `${b.date} ${b.time}`;
    return activeTab === "Upcoming"
      ? first.localeCompare(second)
      : second.localeCompare(first);
  });

  async function handleBook(event) {
    event.preventDefault();
    setMessage("");

    if (form.date < today) {
      setMessage("Please select today or a future date.");
      return;
    }

    const selectedDoctor = doctors.find((doctor) => doctor.name === form.doctor);
    if (!selectedDoctor) {
      setMessage("Please select a doctor.");
      return;
    }

    const conflict = appointments.some((appointment) =>
      appointment.status === "Upcoming" &&
      appointment.doctor === selectedDoctor.name &&
      appointment.date === form.date &&
      appointment.time === form.time
    );

    if (conflict) {
      setMessage("You already booked this doctor at that time.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await createAppointment({
        doctor: selectedDoctor.name,
        specialty: selectedDoctor.specialty,
        date: form.date,
        time: form.time,
        reason: form.reason.trim()
      });
      const created = result.appointment;
      if (!created) throw new Error("The server did not return the new appointment.");
      setAppointments((current) => [...current, created]);
      setActiveTab("Upcoming");
      setShowForm(false);
      setForm({ doctor: "", date: "", time: "", reason: "" });
      setMessage("Appointment saved successfully.");
    } catch (error) {
      setMessage(error.status === 401
        ? "Your session has expired. Please log in again."
        : error.message || "Unable to book appointment. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancel(appointment) {
    const id = getAppointmentId(appointment);
    if (!id || !window.confirm("Cancel this appointment?")) return;

    setMessage("");
    setCancellingId(id);
    try {
      const result = await cancelAppointmentApi(id);
      setAppointments((current) => current.map((item) =>
        getAppointmentId(item) === id
          ? (result.appointment || { ...item, status: "Cancelled" })
          : item
      ));
      setMessage("Appointment cancelled successfully.");
    } catch (error) {
      setMessage(error.status === 401
        ? "Your session has expired. Please log in again."
        : error.message || "Unable to cancel appointment. Please try again.");
    } finally {
      setCancellingId(null);
    }
  }

  return (
    <div className="appointments-page">
      <header className="appointments-header">
        <h1>Appointments</h1>
        <button
          className="book-appointment-btn"
          onClick={() => {
            setShowForm((visible) => !visible);
            setMessage("");
          }}
          type="button"
        >
          <span>▦</span>
          {showForm ? "Close Form" : "Book New Appointment"}
        </button>
      </header>

      {message && <p className="appointment-message" role="status">{message}</p>}

      {showForm && (
        <section className="booking-form-card">
          <h2>Book New Appointment</h2>
          <form onSubmit={handleBook}>
            <label htmlFor="doctor-search">Search providers by name, specialty, or location</label>
            <input
              id="doctor-search"
              type="search"
              value={doctorSearch}
              onChange={(event) => setDoctorSearch(event.target.value)}
              placeholder="e.g. cardiologist or Pune"
            />

            <label htmlFor="doctor">Select Doctor</label>
            <select
              id="doctor"
              value={form.doctor}
              onChange={(event) => setForm({ ...form, doctor: event.target.value })}
              required
              disabled={doctorsLoading || doctors.length === 0}
            >
              <option value="">Select a demo provider</option>
              {doctors.filter((doctor) => `${doctor.name} ${doctor.specialty} ${doctor.location || ""}`.toLowerCase().includes(doctorSearch.trim().toLowerCase())).map((doctor) => (
                <option key={doctor.name} value={doctor.name}>
                  {doctor.name} — {doctor.specialty} ({doctor.location})
                </option>
              ))}
            </select>

            <label htmlFor="date">Appointment Date</label>
            <input
              id="date"
              type="date"
              min={today}
              value={form.date}
              onChange={(event) => setForm({ ...form, date: event.target.value })}
              required
            />

            <label htmlFor="time">Appointment Time</label>
            <input
              id="time"
              type="time"
              value={form.time}
              onChange={(event) => setForm({ ...form, time: event.target.value })}
              required
            />

            <label htmlFor="reason">Reason for visit (optional)</label>
            <input
              id="reason"
              type="text"
              maxLength={500}
              value={form.reason}
              onChange={(event) => setForm({ ...form, reason: event.target.value })}
              placeholder="Brief reason for the appointment"
            />

            <button type="submit" className="book-appointment-btn" disabled={submitting || doctorsLoading || doctors.length === 0}>
              {submitting ? "Saving..." : "Confirm Booking"}
            </button>
          </form>
        </section>
      )}

      <div className="appointment-tabs">
        <button
          className={activeTab === "Upcoming" ? "active" : ""}
          onClick={() => setActiveTab("Upcoming")}
          type="button"
        >
          Upcoming
        </button>
        <button
          className={activeTab === "Past" ? "active" : ""}
          onClick={() => setActiveTab("Past")}
          type="button"
        >
          Past
        </button>
      </div>

      <section className="appointment-list" aria-live="polite">
        {loading ? (
          <div className="appointments-empty"><p>Loading your appointments…</p></div>
        ) : visibleAppointments.length > 0 ? (
          visibleAppointments.map((appointment) => {
            const id = getAppointmentId(appointment);
            const doctorName = appointment.doctor || "Doctor";
            const initials = doctorName
              .replace(/^Dr\.\s*/i, "")
              .split(" ")
              .map((word) => word[0])
              .join("")
              .slice(0, 2)
              .toUpperCase();
            const canCancel = appointment.status === "Upcoming" && appointment.date >= today;

            return (
              <article className="appointment-row" key={id}>
                <div className="doctor-avatar">{initials}</div>
                <div className="doctor-details">
                  <h3>{doctorName}</h3>
                  <p>{appointment.specialty}</p>
                  <div className="appointment-datetime">
                    <span>▦ {formatDate(appointment.date)}</span>
                    <span className="datetime-divider">|</span>
                    <span>◷ {formatTime(appointment.time)}</span>
                  </div>
                  {appointment.reason && <p>Reason: {appointment.reason}</p>}
                </div>

                <div className="appointment-row-actions">
                  <span className={`appointment-status ${(appointment.status || "Upcoming").toLowerCase()}`}>
                    <span className="status-dot">●</span>
                    {appointment.status || "Upcoming"}
                  </span>
                  {canCancel && (
                    <button
                      className="cancel-appointment-btn"
                      onClick={() => handleCancel(appointment)}
                      disabled={cancellingId === id}
                      type="button"
                    >
                      {cancellingId === id ? "Cancelling…" : "Cancel"}
                    </button>
                  )}
                </div>
              </article>
            );
          })
        ) : (
          <div className="appointments-empty">
            <h3>No {activeTab.toLowerCase()} appointments</h3>
            <p>
              {activeTab === "Upcoming"
                ? "Book a new appointment to see it here."
                : "Your past or cancelled appointments will appear here."}
            </p>
          </div>
        )}
      </section>

      <p className="appointments-disclaimer">
        Demo provider directory only. These are sample records, not verified real-world clinicians. Doctor availability and time slots are not verified.
      </p>
    </div>
  );
}
