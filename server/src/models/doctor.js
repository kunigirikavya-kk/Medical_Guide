import mongoose from "mongoose";

const doctorSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    specialty: { type: String, required: true, trim: true, maxlength: 120 },
    location: { type: String, required: true, trim: true, maxlength: 160 },
    clinicName: { type: String, required: true, trim: true, maxlength: 160 },
    isDemo: { type: Boolean, default: true },
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

doctorSchema.index({ name: "text", specialty: "text", location: "text", clinicName: "text" });

export default mongoose.model("Doctor", doctorSchema);
