import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import "./Profile.css";

const EMPTY_PROFILE = { fullName: "", phone: "", city: "", state: "" };

function getInitials(fullName = "") {
  return fullName.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join("") || "MG";
}

export default function Profile() {
  const { user, saveProfile } = useAuth();
  const [formData, setFormData] = useState(EMPTY_PROFILE);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setFormData({
      fullName: user?.fullName || "",
      phone: user?.phone || "",
      city: user?.city || "",
      state: user?.state || "",
    });
  }, [user]);

  function handleChange(event) {
    setFormData((current) => ({ ...current, [event.target.name]: event.target.value }));
    setSaved(false);
    setError("");
  }

  async function handleSave(event) {
    event.preventDefault();
    setError("");
    setSaved(false);
    setSaving(true);
    try {
      await saveProfile({
        fullName: formData.fullName.trim(),
        phone: formData.phone.trim(),
        city: formData.city.trim(),
        state: formData.state.trim(),
      });
      setEditing(false);
      setSaved(true);
    } catch (err) {
      setError(err.message || "Could not save your profile. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  function handleCancel() {
    setFormData({
      fullName: user?.fullName || "",
      phone: user?.phone || "",
      city: user?.city || "",
      state: user?.state || "",
    });
    setEditing(false);
    setError("");
  }

  function renderField(label, name, value, type = "text", readOnly = false) {
    return <div className="profile-field" key={name}>
      <label htmlFor={name}>{label}</label>
      {editing && !readOnly
        ? <input id={name} name={name} type={type} value={formData[name] ?? ""} onChange={handleChange} maxLength={name === "fullName" ? 80 : name === "phone" ? 20 : 80} required={name === "fullName"} />
        : <span>{value || "Not provided"}</span>}
    </div>;
  }

  return (
    <div className="profile-page">
      <header className="profile-header">
        <div className="profile-identity">
          <div className="profile-avatar">{getInitials(user?.fullName)}</div>
          <div><h1>{user?.fullName || "Your profile"}</h1><p>Patient account · {user?.email}</p></div>
        </div>
        {!editing && <button type="button" className="edit-profile-btn" onClick={() => { setEditing(true); setSaved(false); setError(""); }}>Edit Profile</button>}
      </header>

      {saved && <div className="profile-success" role="status">Profile updated successfully.</div>}
      {error && <div className="profile-error" role="alert">{error}</div>}

      <form onSubmit={handleSave}>
        <div className="profile-cards">
          <section className="profile-card">
            <h2><span className="section-icon">♟</span> Account details</h2>
            {renderField("Full name", "fullName", user?.fullName)}
            {renderField("Email address", "email", user?.email, "email", true)}
            {renderField("Phone", "phone", user?.phone, "tel")}
          </section>
          <section className="profile-card">
            <h2><span className="section-icon">⌖</span> Location</h2>
            {renderField("City", "city", user?.city)}
            {renderField("State / union territory", "state", user?.state)}
            <p className="medical-note">Only basic account and contact details are saved here. Do not enter medical records or real health information in this educational demo.</p>
          </section>
        </div>
        {editing && <div className="profile-actions"><button type="button" className="cancel-btn" onClick={handleCancel} disabled={saving}>Cancel</button><button type="submit" className="save-btn" disabled={saving}>{saving ? "Saving…" : "Save changes"}</button></div>}
      </form>
      <p className="profile-disclaimer">MediGuide is an educational demo. Use synthetic information only.</p>
    </div>
  );
}
