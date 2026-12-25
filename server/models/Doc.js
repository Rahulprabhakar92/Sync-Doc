import mongoose from "mongoose";

const docSchema = new mongoose.Schema({
  docId: { type: String, required: true, unique: true },
  members: [{ _id: false, userId: String, role: { type: String, enum: ["owner", "editor", "viewer"] } }],
});

export default mongoose.model("Doc", docSchema);