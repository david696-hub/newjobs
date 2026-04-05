import Availability from "../models/Availability.js";

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

const isValidSlot = (slot) => {
  if (!slot) return false;
  if (!Number.isInteger(slot.dayOfWeek) || slot.dayOfWeek < 0 || slot.dayOfWeek > 6) return false;
  if (!TIME_RE.test(slot.start || "") || !TIME_RE.test(slot.end || "")) return false;
  return true;
};

export const getMyAvailability = async (req, res) => {
  try {
    const userId = req.user.id;
    const availability = await Availability.findOne({ userId }).lean();
    if (!availability) {
      return res.json({ timezone: "UTC", weeklySlots: [], hasAvailability: false });
    }
    return res.json({ ...availability, hasAvailability: true });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

export const upsertMyAvailability = async (req, res) => {
  try {
    const userId = req.user.id;
    const { timezone, weeklySlots } = req.body || {};

    if (timezone && typeof timezone !== "string") {
      return res.status(400).json({ message: "Invalid timezone" });
    }

    const slots = Array.isArray(weeklySlots) ? weeklySlots : [];
    for (const slot of slots) {
      if (!isValidSlot(slot)) {
        return res.status(400).json({ message: "Invalid weeklySlots" });
      }
    }

    const updated = await Availability.findOneAndUpdate(
      { userId },
      {
        $set: {
          timezone: timezone || "UTC",
          weeklySlots: slots,
        },
      },
      { upsert: true, new: true }
    ).lean();

    res.json({ success: true, availability: updated });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
};
