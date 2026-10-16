import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254, index: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ["patient"], default: "patient", immutable: true },
    phone: { type: String, trim: true, default: "", maxlength: 20 },
    city: { type: String, trim: true, default: "", maxlength: 80 },
    state: { type: String, trim: true, default: "", maxlength: 80 },
  },
  { timestamps: true }
);

userSchema.set("toJSON", {
  transform(_doc, ret) {
    delete ret.passwordHash;
    delete ret.__v;
    return ret;
  },
});

export default mongoose.model("User", userSchema);
