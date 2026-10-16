import mongoose from "mongoose";

const hospitalSchema = new mongoose.Schema(
  {
    osmId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    address: { type: String, default: "Address not available", trim: true },
    city: { type: String, required: true, trim: true, index: true },
    cityKey: { type: String, required: true, trim: true, index: true },
    state: { type: String, default: "", trim: true },
    location: {
      type: { type: String, enum: ["Point"], default: "Point" },
      coordinates: { type: [Number], required: true },
    },
    imageUrl: { type: String, default: "" },
    source: { type: String, default: "OpenStreetMap" },
    sourceUrl: { type: String, required: true },
    lastFetchedAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

hospitalSchema.index({ location: "2dsphere" });
hospitalSchema.index({ cityKey: 1, lastFetchedAt: -1 });

export default mongoose.model("Hospital", hospitalSchema);
