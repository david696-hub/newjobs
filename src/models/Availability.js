import mongoose from "mongoose";

const weeklySlotSchema = new mongoose.Schema(
  {
    dayOfWeek: { type: Number, min: 0, max: 6, required: true },
    start: { type: String, required: true }, // "HH:mm"
    end: { type: String, required: true }, // "HH:mm"
  },
  { _id: false }
);

const availabilitySchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    timezone: { type: String, default: "UTC" },
    weeklySlots: { type: [weeklySlotSchema], default: [] },
  },
  { timestamps: true }
);

availabilitySchema.index({ userId: 1 });

const Availability = mongoose.model("Availability", availabilitySchema);

export default Availability;
