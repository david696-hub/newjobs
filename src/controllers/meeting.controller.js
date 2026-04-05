import Meeting from "../models/meeting.model.js";
import User from "../models/User.js";
import Availability from "../models/Availability.js";

const WEEKDAY_MAP = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

const timeToMinutes = (hhmm) => {
  const [h, m] = String(hhmm || "0:0").split(":").map((v) => parseInt(v, 10));
  return (h * 60) + (m || 0);
};

const getLocalTimeParts = (date, timeZone) => {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = dtf.formatToParts(date);
  const weekday = parts.find((p) => p.type === "weekday")?.value;
  const hour = parts.find((p) => p.type === "hour")?.value || "00";
  const minute = parts.find((p) => p.type === "minute")?.value || "00";
  return {
    dayOfWeek: WEEKDAY_MAP[weekday] ?? 0,
    minutesOfDay: timeToMinutes(`${hour}:${minute}`),
    localTime: `${hour}:${minute}`,
  };
};

const isWithinSlot = (minutes, slotStart, slotEnd) => {
  if (slotEnd > slotStart) return minutes >= slotStart && minutes < slotEnd;
  // Overnight slot (e.g. 22:00 - 02:00)
  return minutes >= slotStart || minutes < slotEnd;
};

const getBaseUrl = (req) => `${req.protocol}://${req.get("host")}`;

const formatIcsDate = (date) => {
  const d = new Date(date);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
};

const buildInviteIcs = ({ meeting, organizerEmail, organizerName, baseUrl }) => {
  const start = formatIcsDate(meeting.meetingDateTime);
  const end = formatIcsDate(new Date(new Date(meeting.meetingDateTime).getTime() + (meeting.duration || 60) * 60000));
  const uid = `${meeting.meetingId}@jobportal`;
  const roomJoinUrl = `${baseUrl}${meeting.roomUrl || `/video-room/${meeting.meetingId}`}`;
  const attendees = (meeting.participants || [])
    .filter((p) => p.email)
    .map((p) => `ATTENDEE;CN=${p.email}:MAILTO:${p.email}`)
    .join("\n");

  const lines = [
    "BEGIN:VCALENDAR",
    "PRODID:-//JobPortal//Interview//EN",
    "VERSION:2.0",
    "CALSCALE:GREGORIAN",
    "METHOD:REQUEST",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${formatIcsDate(new Date())}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${meeting.title}`,
    `DESCRIPTION:${(meeting.description || "").replace(/\n/g, "\\n")}\\nJoin: ${roomJoinUrl}`,
    `ORGANIZER;CN=${organizerName || organizerEmail || "Organizer"}:MAILTO:${organizerEmail || "no-reply@jobportal"}`,
    attendees,
    `LOCATION:${roomJoinUrl}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter(Boolean);

  return lines.join("\n");
};

const buildParticipantList = async (participants) => {
  let participantList = [];
  if (participants && String(participants).trim()) {
    const emails = String(participants).split(',').map(email => email.trim()).filter(email => email);
    const users = await User.find({ email: { $in: emails } }).select("_id email");
    const userByEmail = new Map(users.map(u => [String(u.email).toLowerCase(), u]));
    participantList = emails.map(email => {
      const userMatch = userByEmail.get(String(email).toLowerCase());
      return { email, userId: userMatch?._id, status: 'invited' };
    });
  }
  return participantList;
};

const checkAvailabilityConflicts = async ({ organizerId, organizerEmail, participantList, meetingDate }) => {
  const userIdsToCheck = [
    organizerId,
    ...participantList.filter(p => p.userId).map(p => p.userId),
  ];

  const availabilityList = await Availability.find({ userId: { $in: userIdsToCheck } }).lean();
  const availabilityByUser = new Map(availabilityList.map(a => [String(a.userId), a]));

  const userIdToEmail = new Map();
  if (organizerEmail) userIdToEmail.set(String(organizerId), organizerEmail);
  participantList.forEach(p => {
    if (p.userId && p.email) userIdToEmail.set(String(p.userId), p.email);
  });

  const conflicts = [];
  for (const targetUserId of userIdsToCheck) {
    const availability = availabilityByUser.get(String(targetUserId));
    if (!availability || !Array.isArray(availability.weeklySlots) || availability.weeklySlots.length === 0) {
      continue;
    }

    const tz = availability.timezone || "UTC";
    const local = getLocalTimeParts(meetingDate, tz);
    const slotsForDay = availability.weeklySlots.filter(s => s.dayOfWeek === local.dayOfWeek);
    const isAvailable = slotsForDay.some(s => isWithinSlot(local.minutesOfDay, timeToMinutes(s.start), timeToMinutes(s.end)));

    if (!isAvailable) {
      conflicts.push({
        userId: String(targetUserId),
        email: userIdToEmail.get(String(targetUserId)) || null,
        timezone: tz,
        localTime: local.localTime,
        dayOfWeek: local.dayOfWeek,
        availableSlots: slotsForDay.map(s => ({ start: s.start, end: s.end })),
      });
    }
  }

  return conflicts;
};

// Schedule a new meeting
export const scheduleMeeting = async (req, res) => {
  try {
    const { title, description, date, time, duration, participants, meetingDateTime, timezone, ignoreAvailability } = req.body;
    const userId = req.user.id;

    // Get user details
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Create meeting date/time
    const meetingDate = meetingDateTime ? new Date(meetingDateTime) : new Date(`${date}T${time}`);
    
    // Validate future date
    if (meetingDate <= new Date() || Number.isNaN(meetingDate.getTime())) {
      return res.status(400).json({ message: "Meeting must be scheduled for a future date and time" });
    }

    // Generate unique meeting ID
    const meetingId = `meeting_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    // Parse participants
    const participantList = await buildParticipantList(participants);

    // Availability check (organizer + known participants)
    const shouldCheckAvailability = ignoreAvailability !== true && ignoreAvailability !== "true";
    if (shouldCheckAvailability) {
      const conflicts = await checkAvailabilityConflicts({
        organizerId: userId,
        organizerEmail: user.email,
        participantList,
        meetingDate,
      });
      if (conflicts.length > 0) {
        return res.status(409).json({
          message: "One or more participants are not available at the selected time",
          conflicts,
        });
      }
    }

    // Create meeting
    const meeting = new Meeting({
      meetingId,
      title,
      description,
      scheduledBy: userId,
      scheduledByName: user.username || user.email,
      meetingDateTime: meetingDate,
      duration: duration || 60,
      participants: participantList,
      roomUrl: `/video-room/${meetingId}`,
      timezone: timezone || "UTC"
    });

    await meeting.save();

    const baseUrl = getBaseUrl(req);
    res.status(201).json({
      success: true,
      meeting: {
        meetingId: meeting.meetingId,
        title: meeting.title,
        description: meeting.description,
        scheduledBy: meeting.scheduledBy,
        scheduledByName: meeting.scheduledByName,
        meetingDateTime: meeting.meetingDateTime,
        duration: meeting.duration,
        participants: meeting.participants,
        status: meeting.status,
        roomUrl: meeting.roomUrl,
        roomJoinUrl: `${baseUrl}${meeting.roomUrl}`,
        calendarInviteUrl: `${baseUrl}/api/meetings/${meeting.meetingId}/invite.ics`,
        timezone: meeting.timezone,
        createdAt: meeting.createdAt
      }
    });
  } catch (error) {
    console.error("Error scheduling meeting:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Get all scheduled meetings for a user
export const getScheduledMeetings = async (req, res) => {
  try {
    const userId = req.user.id;
    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Find meetings where user is organizer or participant
    const meetings = await Meeting.find({
      $or: [
        { scheduledBy: userId },
        { 'participants.email': user.email }
      ],
      meetingDateTime: { $gte: new Date() }, // Only future meetings
      status: { $in: ['scheduled', 'ongoing'] }
    }).sort({ meetingDateTime: 1 });

    const baseUrl = getBaseUrl(req);
    res.json({
      success: true,
      meetings: meetings.map(meeting => ({
        meetingId: meeting.meetingId,
        title: meeting.title,
        description: meeting.description,
        scheduledBy: meeting.scheduledBy,
        scheduledByName: meeting.scheduledByName,
        meetingDateTime: meeting.meetingDateTime,
        duration: meeting.duration,
        participants: meeting.participants,
        status: meeting.status,
        roomUrl: meeting.roomUrl,
        roomJoinUrl: `${baseUrl}${meeting.roomUrl}`,
        calendarInviteUrl: `${baseUrl}/api/meetings/${meeting.meetingId}/invite.ics`,
        timezone: meeting.timezone,
        createdAt: meeting.createdAt
      }))
    });
  } catch (error) {
    console.error("Error fetching meetings:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Get meeting by ID
export const getMeetingById = async (req, res) => {
  try {
    const { meetingId } = req.params;
    
    const meeting = await Meeting.findOne({ meetingId }).populate('scheduledBy', 'name email');
    
    if (!meeting) {
      return res.status(404).json({ message: "Meeting not found" });
    }

    const baseUrl = getBaseUrl(req);
    res.json({
      success: true,
      meeting: {
        meetingId: meeting.meetingId,
        title: meeting.title,
        description: meeting.description,
        scheduledBy: meeting.scheduledBy,
        scheduledByName: meeting.scheduledByName,
        meetingDateTime: meeting.meetingDateTime,
        duration: meeting.duration,
        participants: meeting.participants,
        status: meeting.status,
        roomUrl: meeting.roomUrl,
        roomJoinUrl: `${baseUrl}${meeting.roomUrl}`,
        calendarInviteUrl: `${baseUrl}/api/meetings/${meeting.meetingId}/invite.ics`,
        timezone: meeting.timezone,
        createdAt: meeting.createdAt
      }
    });
  } catch (error) {
    console.error("Error fetching meeting:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Update meeting status
export const updateMeetingStatus = async (req, res) => {
  try {
    const { meetingId } = req.params;
    const { status } = req.body;
    const userId = req.user.id;

    const meeting = await Meeting.findOne({ meetingId });
    
    if (!meeting) {
      return res.status(404).json({ message: "Meeting not found" });
    }

    // Only the organizer can update meeting status
    if (meeting.scheduledBy.toString() !== userId) {
      return res.status(403).json({ message: "Only the meeting organizer can update the status" });
    }

    meeting.status = status;
    await meeting.save();

    res.json({
      success: true,
      message: "Meeting status updated successfully",
      meeting: {
        meetingId: meeting.meetingId,
        status: meeting.status
      }
    });
  } catch (error) {
    console.error("Error updating meeting status:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Cancel meeting
export const cancelMeeting = async (req, res) => {
  try {
    const { meetingId } = req.params;
    const userId = req.user.id;

    const meeting = await Meeting.findOne({ meetingId });
    
    if (!meeting) {
      return res.status(404).json({ message: "Meeting not found" });
    }

    // Only the organizer can cancel the meeting
    if (meeting.scheduledBy.toString() !== userId) {
      return res.status(403).json({ message: "Only the meeting organizer can cancel the meeting" });
    }

    meeting.status = 'cancelled';
    await meeting.save();

    res.json({
      success: true,
      message: "Meeting cancelled successfully"
    });
  } catch (error) {
    console.error("Error cancelling meeting:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Download calendar invite (.ics)
export const getMeetingInvite = async (req, res) => {
  try {
    const { meetingId } = req.params;
    const meeting = await Meeting.findOne({ meetingId }).lean();
    if (!meeting) {
      return res.status(404).json({ message: "Meeting not found" });
    }

    const organizer = await User.findById(meeting.scheduledBy).select("email username").lean();
    const baseUrl = getBaseUrl(req);
    const ics = buildInviteIcs({
      meeting,
      organizerEmail: organizer?.email,
      organizerName: organizer?.username,
      baseUrl,
    });

    res.setHeader("Content-Type", "text/calendar; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="meeting-${meeting.meetingId}.ics"`);
    return res.send(ics);
  } catch (error) {
    console.error("Error generating meeting invite:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

// Check availability without scheduling a meeting
export const checkMeetingAvailability = async (req, res) => {
  try {
    const { participants, meetingDateTime, date, time } = req.body || {};
    const userId = req.user.id;
    const user = await User.findById(userId).select("email");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const meetingDate = meetingDateTime ? new Date(meetingDateTime) : new Date(`${date}T${time}`);
    if (meetingDate <= new Date() || Number.isNaN(meetingDate.getTime())) {
      return res.status(400).json({ message: "Meeting must be scheduled for a future date and time" });
    }

    const participantList = await buildParticipantList(participants);
    const conflicts = await checkAvailabilityConflicts({
      organizerId: userId,
      organizerEmail: user.email,
      participantList,
      meetingDate,
    });

    return res.json({ success: true, conflicts });
  } catch (error) {
    console.error("Error checking availability:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};
