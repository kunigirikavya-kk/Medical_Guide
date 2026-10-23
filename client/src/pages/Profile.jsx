import React, { useState } from "react";
import "./Profile.css";

const mockPatient = {
  fullName: "Venkata Vikrant",
  role: "Patient",
  dob: "1988-05-14",
  phone: "+91 91123 14567",
  email: "vikrant@example.com",
  address: "Hyderabad, Telangana, India",
  bloodType: "O+",
  allergies: ["Penicillin", "Peanuts"],
  medications: [
    "Lisinopril · 10 mg · Once daily",
    "Levothyroxine · 75 mcg · Once daily",
    "Vitamin D3 · 2,000 IU · Once daily"
  ],
  emergencyName: "Michael Jenkins",
  relationship: "Spouse",
  emergencyPhone: "+91 98790 96543",
  emergencyAddress: "Hyderabad, Telangana, India"
};

function getInitials(fullName = "") {
  return fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((name) => name[0].toUpperCase())
    .join("");
}

function displayValue(value) {
  return value || "Not added yet";
}

export default function Profile() {
  const [patient, setPatient] = useState(mockPatient);
  const [formData, setFormData] = useState(mockPatient);
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;
    setFormData((previous) => ({ ...previous, [name]: value }));
    setSaved(false);
  }

  function handleSave(event) {
    event.preventDefault();
    setPatient({ ...formData });
    setEditing(false);
    setSaved(true);
  }

  function handleCancel() {
    setFormData({ ...patient });
    setEditing(false);
  }

  function formatDate(value) {
    if (!value) return "Not added yet";
    return new Date(value + "T00:00:00").toLocaleDateString("en-IN", {
      day: "numeric",
      month: "long",
      year: "numeric"
    });
  }

  function renderField(label, name, value, type = "text") {
    return (
      <div className="profile-field" key={name}>
        <label htmlFor={name}>{label}</label>
        {editing ? (
          <input
            id={name}
            name={name}
            type={type}
            value={formData[name] ?? ""}
            onChange={handleChange}
            required={name === "fullName"}
          />
        ) : (
          <span>{name === "dob" ? formatDate(value) : displayValue(value)}</span>
        )}
      </div>
    );
  }

  return (
    <main className="profile-page">
      <div className="profile-page-intro">
        <div>
          <p className="profile-eyebrow">YOUR MEDIGUIDE ACCOUNT</p>
          <h1>My profile</h1>
          <p className="profile-subtitle">
            Keep your personal details and care information organised in one place.
          </p>
        </div>
        <div className="profile-privacy-note">
          <span className="privacy-icon" aria-hidden="true">⌑</span>
          <span><strong>Your information matters</strong><small>Review your details and keep them up to date.</small></span>
        </div>
      </div>

      {saved && (
        <div className="profile-success" role="status">
          <span aria-hidden="true">✓</span>
          <div><strong>Changes saved</strong><p>Your profile has been updated for this session.</p></div>
          <button type="button" aria-label="Dismiss confirmation" onClick={() => setSaved(false)}>×</button>
        </div>
      )}

      <section className="profile-hero" aria-label="Patient profile summary">
        <div className="profile-hero-pattern" aria-hidden="true" />
        <div className="profile-hero-content">
          <div className="profile-avatar" aria-label={patient.fullName + " initials"}>
            {getInitials(patient.fullName) || "MG"}
            <span className="avatar-status" title="Patient profile" />
          </div>
          <div className="profile-hero-copy">
            <span className="profile-member-label"><span className="member-dot" /> PATIENT PROFILE</span>
            <h2>{patient.fullName || "Your name"}</h2>
            <p>Your care journey, thoughtfully organised.</p>
            <div className="profile-hero-meta">
              <span><span aria-hidden="true">✉</span> {patient.email || "Email not added"}</span>
              <span><span aria-hidden="true">⌖</span> {patient.address || "Location not added"}</span>
            </div>
          </div>
        </div>
        {!editing && (
          <button
            type="button"
            className="edit-profile-btn"
            onClick={() => {
              setFormData({ ...patient });
              setEditing(true);
              setSaved(false);
            }}
          >
            <span aria-hidden="true">✎</span> Edit profile
          </button>
        )}
        {editing && <span className="editing-indicator">Editing your details</span>}
      </section>

      <div className="profile-section-heading">
        <div>
          <h2>Your information</h2>
          <p>Details are grouped to make them easy to review.</p>
        </div>
        <span className="profile-demo-label">DEMO PROFILE</span>
      </div>

      <form onSubmit={handleSave}>
        <div className="profile-cards">
          <section className="profile-card">
            <div className="profile-card-heading">
              <span className="section-icon personal-icon" aria-hidden="true">♙</span>
              <div><h3>Personal details</h3><p>Basic information about you</p></div>
            </div>
            <div className="profile-fields-grid">
              {renderField("Full name", "fullName", patient.fullName)}
              {renderField("Date of birth", "dob", patient.dob, "date")}
              {renderField("Phone number", "phone", patient.phone, "tel")}
              {renderField("Email address", "email", patient.email, "email")}
              <div className="profile-field profile-field-wide">
                {renderField("Location", "address", patient.address)}
              </div>
            </div>
          </section>

          <section className="profile-card">
            <div className="profile-card-heading">
              <span className="section-icon medical-icon" aria-hidden="true">✚</span>
              <div><h3>Health overview</h3><p>Helpful details for your care team</p></div>
            </div>
            <div className="blood-type-panel">
              <div className="blood-type-symbol" aria-hidden="true">+</div>
              <div><span>Blood group</span><strong>{patient.bloodType || "Not provided"}</strong></div>
              <span className="health-panel-caption">Medical detail</span>
            </div>
            <div className="profile-field health-field">
              <label>Known allergies</label>
              <div className="allergy-list">
                {patient.allergies.length ? patient.allergies.map((allergy) => (
                  <span className="allergy-tag" key={allergy}><span aria-hidden="true">!</span>{allergy}</span>
                )) : <span className="muted-value">None added</span>}
              </div>
            </div>
            <div className="profile-field medication-field">
              <label>Current medications</label>
              <ul className="medication-list">
                {patient.medications.map((medicine) => <li key={medicine}>{medicine}</li>)}
              </ul>
            </div>
            <p className="medical-note"><span aria-hidden="true">ⓘ</span> Demo information only. Confirm medical details with a qualified healthcare professional.</p>
          </section>
        </div>

        <section className="profile-card emergency-card">
          <div className="profile-card-heading">
            <span className="section-icon emergency-icon" aria-hidden="true">♡</span>
            <div><h3>Emergency contact</h3><p>Someone to reach if you need support</p></div>
            <span className="optional-label">OPTIONAL</span>
          </div>
          <div className="emergency-grid">
            {renderField("Contact name", "emergencyName", patient.emergencyName)}
            {renderField("Relationship", "relationship", patient.relationship)}
            {renderField("Phone number", "emergencyPhone", patient.emergencyPhone, "tel")}
            {renderField("Location", "emergencyAddress", patient.emergencyAddress)}
          </div>
        </section>

        {editing && (
          <div className="profile-actions">
            <p>Review your changes before saving.</p>
            <div className="profile-action-buttons">
              <button type="button" className="cancel-btn" onClick={handleCancel}>Cancel</button>
              <button type="submit" className="save-btn"><span aria-hidden="true">✓</span> Save changes</button>
            </div>
          </div>
        )}
      </form>

      <footer className="profile-footer">
        <span className="footer-shield" aria-hidden="true">✓</span>
        <p><strong>Your care, your information.</strong> Only add health details you are comfortable sharing.</p>
        <span className="footer-brand">MediGuide <span aria-hidden="true">✚</span></span>
      </footer>
    </main>
  );
}
