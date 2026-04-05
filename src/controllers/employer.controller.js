import Job from "../models/Job.js";
import User from "../models/User.js";
import path from "path";
import JobApplication from "../models/JobApplication.js";
import Notification from "../models/notification.model.js";
import Meeting from "../models/meeting.model.js";
import { normalizeUserMedia } from "../utils/mediaUrls.js";

const ALLOWED_STATUS = ["applied", "screen", "interview", "offer", "hired", "rejected", "withdrawn"];

const createEmployerNotification = async ({ recipient, sender, jobId, message, type = "system", link = "/employer" }) => {
  if (!recipient) return;
  await Notification.create({
    recipient,
    sender,
    job: jobId || undefined,
    message,
    type,
    link,
  });
};
// List applicants for a job (employer only)
export async function listApplicants(req, res) {
  try {
    const jobId = req.params.jobId;
    const job = await Job.findById(jobId).populate(
      'applicants',
      'username email profilePicture headline cv role location bio experience socialLinks'
    );
    if (!job) return res.status(404).json({ message: 'Job not found' });

    // Only allow the job owner to view applicants
    if (!req.user || job.postedBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to view applicants for this job' });
    }

    // Load pipeline data for applicants
    const applications = await JobApplication.find({ jobId: job._id })
      .populate('userId', 'username email profilePicture headline cv role location bio experience socialLinks')
      .lean();
    const appByUserId = new Map(applications.map(a => [String(a.userId?._id || a.userId), a]));
    const meetings = await Meeting.find({ jobId: job._id }).lean();
    const meetingsByApplicant = new Map();
    for (const meeting of meetings) {
      for (const participant of meeting.participants || []) {
        if (!participant?.applicationUserId) continue;
        const key = String(participant.applicationUserId);
        const current = meetingsByApplicant.get(key) || [];
        current.push({
          meetingId: meeting.meetingId,
          title: meeting.title,
          agenda: meeting.agenda || "",
          externalMeetingLink: meeting.externalMeetingLink || "",
          roomUrl: meeting.roomUrl || "",
          meetingDateTime: meeting.meetingDateTime,
          participantStatus: participant.status || "invited",
          feedback: (meeting.feedback || []).find(
            (entry) => String(entry.applicationUserId) === String(participant.applicationUserId)
          ) || null,
        });
        meetingsByApplicant.set(key, current);
      }
    }

    // Mark which applicants are shortlisted
    const shortlistedSet = new Set((job.shortlisted || []).map(id => id.toString()));
    const applicants = (job.applicants || []).map(a => {
      const app = appByUserId.get(String(a._id));
      const normalizedApplicant = normalizeUserMedia(req, a);
      return {
        _id: normalizedApplicant._id,
        username: normalizedApplicant.username,
        email: normalizedApplicant.email,
        profilePicture: normalizedApplicant.profilePicture,
        headline: normalizedApplicant.headline,
        cv: normalizedApplicant.cv,
        role: normalizedApplicant.role,
        shortlisted: shortlistedSet.has(a._id.toString()),
        applicationId: app?._id || null,
        status: app?.status || "applied",
        scorecard: app?.scorecard || {},
        coverLetter: app?.coverLetter || "",
        screeningResponses: app?.screeningResponses || [],
        appliedAt: app?.createdAt || null,
        applicantProfile: {
          username: app?.applicantProfile?.username || a.username || "",
          email: app?.applicantProfile?.email || a.email || "",
          headline: app?.applicantProfile?.headline || a.headline || "",
          location: app?.applicantProfile?.location || a.location || "",
          bio: app?.applicantProfile?.bio || a.bio || "",
          linkedin: app?.applicantProfile?.linkedin || a.socialLinks?.linkedin || "",
          github: app?.applicantProfile?.github || a.socialLinks?.github || "",
          website: app?.applicantProfile?.website || a.socialLinks?.website || "",
          experience:
            app?.applicantProfile?.experience ||
            (Array.isArray(a.experience)
              ? a.experience.map((item) => ({
                  title: item?.title || "",
                  company: item?.company || "",
                  duration: item?.duration || "",
                }))
              : []),
        },
        employerNotes: app?.employerNotes || "",
        employerTags: app?.employerTags || [],
        rejectReason: app?.rejectReason || "",
        matchScore: app?.matchScore || 0,
        matchDetails: app?.matchDetails || {},
        timeline: app?.statusHistory || [],
        interviewFeedback: app?.interviewFeedback || [],
        cvStatus: app?.cv || a.cv ? "uploaded" : "missing",
        skillKeywords: [...new Set([...(app?.matchDetails?.matchedSkills || []), ...(app?.matchDetails?.missingSkills || [])])],
        appliedDate: app?.createdAt || null,
        scorecardAverage: averageScorecard(app?.scorecard),
        interviews: meetingsByApplicant.get(String(a._id)) || []
      };
    });

    return res.json({ jobId: job._id, title: job.title, applicants });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
}

function averageScorecard(scorecard = {}) {
  const values = [scorecard.skills, scorecard.communication, scorecard.cultureFit].filter(
    (value) => typeof value === "number"
  );
  if (values.length === 0) return null;
  return Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(1));
}

export async function updateApplicationStatus(req, res) {
  try {
    const { jobId, userId } = req.params;
    const { status, rejectReason } = req.body;
    if (!ALLOWED_STATUS.includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }
    const job = await Job.findById(jobId);
    if (!job) return res.status(404).json({ message: "Job not found" });
    if (!req.user || job.postedBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized" });
    }

    const updated = await JobApplication.findOneAndUpdate(
      { jobId, userId },
      {
        $set: {
          status,
          updatedBy: req.user._id,
          rejectReason: status === "rejected" ? (rejectReason || "") : "",
        },
        $push: { statusHistory: { status, changedAt: new Date(), changedBy: req.user._id } }
      },
      { new: true, upsert: true }
    ).lean();

    if (status === "interview") {
      await createEmployerNotification({
        recipient: req.user._id,
        sender: userId,
        jobId,
        message: "Candidate moved to interview stage.",
        type: "system",
      });
    }

    return res.json({ success: true, application: updated });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Server error" });
  }
}

export async function bulkUpdateApplicationStatus(req, res) {
  try {
    const { jobId } = req.params;
    const { userIds, status, rejectReason } = req.body;
    if (!ALLOWED_STATUS.includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }
    if (!Array.isArray(userIds) || userIds.length === 0) {
      return res.status(400).json({ message: "userIds is required" });
    }
    const job = await Job.findById(jobId);
    if (!job) return res.status(404).json({ message: "Job not found" });
    if (!req.user || job.postedBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized" });
    }

    const now = new Date();
    const ops = userIds.map((userId) => ({
      updateOne: {
        filter: { jobId, userId },
        update: {
          $set: {
            status,
            updatedBy: req.user._id,
            rejectReason: status === "rejected" ? (rejectReason || "") : "",
          },
          $push: { statusHistory: { status, changedAt: now, changedBy: req.user._id } }
        },
        upsert: true
      }
    }));

    await JobApplication.bulkWrite(ops, { ordered: false });
    if (status === "interview") {
      await createEmployerNotification({
        recipient: req.user._id,
        sender: req.user._id,
        jobId,
        message: `${userIds.length} candidates moved to interview stage.`,
        type: "system",
      });
    }
    return res.json({ success: true, updated: userIds.length, status });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Server error" });
  }
}

export async function getJobStageAnalytics(req, res) {
  try {
    const { jobId } = req.params;
    const job = await Job.findById(jobId);
    if (!job) return res.status(404).json({ message: "Job not found" });
    if (!req.user || job.postedBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized" });
    }

    const stages = ["applied", "screen", "interview", "offer", "hired"];
    const applications = await JobApplication.find({ jobId }).lean();

    const counts = stages.reduce((acc, s) => ({ ...acc, [s]: 0 }), {});
    const conversions = stages.reduce((acc, s) => ({ ...acc, [s]: 0 }), {});
    const avgTimeDays = stages.reduce((acc, s) => ({ ...acc, [s]: 0 }), {});
    const timeBuckets = stages.reduce((acc, s) => ({ ...acc, [s]: [] }), {});

    for (const app of applications) {
      const current = app.status || "applied";
      if (counts[current] !== undefined) counts[current] += 1;

      const history = Array.isArray(app.statusHistory) ? app.statusHistory : [];
      const sorted = [...history].sort((a, b) => new Date(a.changedAt) - new Date(b.changedAt));

      const idxByStatus = new Map();
      sorted.forEach((h, idx) => {
        if (!idxByStatus.has(h.status)) idxByStatus.set(h.status, idx);
      });

      for (const stage of stages) {
        if (idxByStatus.has(stage)) {
          conversions[stage] += 1;
        }
      }

      for (let i = 0; i < sorted.length; i++) {
        const entry = sorted[i];
        if (!stages.includes(entry.status)) continue;
        const start = new Date(entry.changedAt);
        const end = sorted[i + 1] ? new Date(sorted[i + 1].changedAt) : new Date();
        const days = (end - start) / (1000 * 60 * 60 * 24);
        if (Number.isFinite(days)) timeBuckets[entry.status].push(days);
      }
    }

    for (const stage of stages) {
      const values = timeBuckets[stage];
      if (values.length > 0) {
        const sum = values.reduce((a, b) => a + b, 0);
        avgTimeDays[stage] = Number((sum / values.length).toFixed(2));
      }
    }

    const totalApplied = counts.applied || 0;
    const conversionRates = stages.reduce((acc, s) => {
      const reached = conversions[s] || 0;
      acc[s] = totalApplied > 0 ? Number(((reached / totalApplied) * 100).toFixed(1)) : 0;
      return acc;
    }, {});

    res.json({
      jobId,
      stages,
      counts,
      conversionRates,
      avgTimeDays
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Server error" });
  }
}

export async function updateApplicationScorecard(req, res) {
  try {
    const { jobId, userId } = req.params;
    const { skills, communication, cultureFit, overallRecommendation, notes } = req.body || {};
    const job = await Job.findById(jobId);
    if (!job) return res.status(404).json({ message: "Job not found" });
    if (!req.user || job.postedBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized" });
    }

    const payload = {
      "scorecard.skills": skills ?? null,
      "scorecard.communication": communication ?? null,
      "scorecard.cultureFit": cultureFit ?? null,
      "scorecard.overallRecommendation": overallRecommendation ?? "",
      "scorecard.notes": notes ?? "",
      updatedBy: req.user._id
    };

    const updated = await JobApplication.findOneAndUpdate(
      { jobId, userId },
      { $set: payload },
      { new: true, upsert: true }
    ).lean();

    return res.json({ success: true, application: updated });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Server error" });
  }
}

export async function updateApplicationNotes(req, res) {
  try {
    const { jobId, userId } = req.params;
    const { employerNotes, employerTags } = req.body || {};
    const job = await Job.findById(jobId);
    if (!job) return res.status(404).json({ message: "Job not found" });
    if (!req.user || job.postedBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized" });
    }

    const normalizedTags = Array.isArray(employerTags)
      ? employerTags
          .map((tag) => String(tag || "").trim())
          .filter(Boolean)
          .slice(0, 20)
      : [];

    const updated = await JobApplication.findOneAndUpdate(
      { jobId, userId },
      {
        $set: {
          employerNotes: employerNotes || "",
          employerTags: normalizedTags,
          updatedBy: req.user._id,
        },
      },
      { new: true, upsert: true }
    ).lean();

    return res.json({ success: true, application: updated });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Server error" });
  }
}

// Shortlist a candidate
export async function shortlistCandidate(req, res) {
  try {
    const { jobId, userId } = req.params;
    const job = await Job.findById(jobId);
    if (!job) return res.status(404).json({ message: 'Job not found' });
    if (!req.user || job.postedBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (!job.shortlisted) job.shortlisted = [];
    const exists = job.shortlisted.some(id => id.toString() === userId);
    if (!exists) job.shortlisted.push(userId);
    await job.save();

    await createEmployerNotification({
      recipient: req.user._id,
      sender: userId,
      jobId,
      message: "Candidate added to shortlist.",
      type: "shortlist",
    });

    return res.json({ message: 'Candidate shortlisted', jobId: job._id, userId });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
}

// Remove from shortlist
export async function unshortlistCandidate(req, res) {
  try {
    const { jobId, userId } = req.params;
    const job = await Job.findById(jobId);
    if (!job) return res.status(404).json({ message: 'Job not found' });
    if (!req.user || job.postedBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    job.shortlisted = (job.shortlisted || []).filter(id => id.toString() !== userId);
    await job.save();

    return res.json({ message: 'Candidate removed from shortlist', jobId: job._id, userId });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
}

export async function bulkShortlistCandidates(req, res) {
  try {
    const { jobId } = req.params;
    const { userIds } = req.body || {};
    if (!Array.isArray(userIds) || userIds.length === 0) {
      return res.status(400).json({ message: "userIds is required" });
    }
    const job = await Job.findById(jobId);
    if (!job) return res.status(404).json({ message: "Job not found" });
    if (!req.user || job.postedBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized" });
    }

    const shortlistSet = new Set((job.shortlisted || []).map((id) => String(id)));
    userIds.forEach((id) => shortlistSet.add(String(id)));
    job.shortlisted = Array.from(shortlistSet);
    await job.save();

    await createEmployerNotification({
      recipient: req.user._id,
      sender: req.user._id,
      jobId,
      message: `${userIds.length} candidates added to shortlist.`,
      type: "shortlist",
    });

    return res.json({ success: true, shortlisted: userIds.length });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Server error" });
  }
}

export async function scheduleInterviewKit(req, res) {
  try {
    const { jobId } = req.params;
    const {
      userIds,
      title,
      description,
      agenda,
      externalMeetingLink,
      meetingDateTime,
      timezone,
      duration,
    } = req.body || {};

    if (!Array.isArray(userIds) || userIds.length === 0) {
      return res.status(400).json({ message: "userIds is required" });
    }
    const job = await Job.findById(jobId);
    if (!job) return res.status(404).json({ message: "Job not found" });
    if (!req.user || job.postedBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized" });
    }

    const applications = await JobApplication.find({ jobId, userId: { $in: userIds } }).lean();
    const userDocs = await User.find({ _id: { $in: userIds } }).select("email").lean();
    const emailById = new Map(userDocs.map((user) => [String(user._id), user.email]));
    const participantList = userIds.map((userId) => ({
      email: emailById.get(String(userId)) || "",
      userId,
      applicationUserId: userId,
      status: "invited",
    }));

    const meetingId = `meeting_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    const meeting = await Meeting.create({
      meetingId,
      title: title || `Interview - ${job.title}`,
      description: description || "",
      agenda: agenda || "",
      externalMeetingLink: externalMeetingLink || "",
      scheduledBy: req.user._id,
      scheduledByName: req.user.username || req.user.email,
      jobId,
      meetingDateTime: new Date(meetingDateTime),
      duration: duration || 45,
      participants: participantList,
      roomUrl: `/video-room/${meetingId}`,
      timezone: timezone || "UTC",
    });

    const now = new Date();
    const ops = applications.map((application) => ({
      updateOne: {
        filter: { _id: application._id },
        update: {
          $set: { status: "interview", updatedBy: req.user._id },
          $push: {
            statusHistory: { status: "interview", changedAt: now, changedBy: req.user._id },
          },
        },
      },
    }));
    if (ops.length > 0) {
      await JobApplication.bulkWrite(ops, { ordered: false });
    }

    await createEmployerNotification({
      recipient: req.user._id,
      sender: req.user._id,
      jobId,
      message: `Interview kit scheduled for ${participantList.length} candidates.`,
      type: "system",
    });

    return res.status(201).json({ success: true, meeting });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Server error" });
  }
}

export async function saveInterviewFeedback(req, res) {
  try {
    const { jobId, userId } = req.params;
    const { meetingId, summary, recommendation, notes } = req.body || {};
    const job = await Job.findById(jobId);
    if (!job) return res.status(404).json({ message: "Job not found" });
    if (!req.user || job.postedBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized" });
    }

    const feedbackEntry = {
      meetingId: meetingId || "",
      summary: summary || "",
      recommendation: recommendation || "",
      notes: notes || "",
      createdAt: new Date(),
      createdBy: req.user._id,
    };

    const updated = await JobApplication.findOneAndUpdate(
      { jobId, userId },
      {
        $push: { interviewFeedback: feedbackEntry },
        $set: { updatedBy: req.user._id },
      },
      { new: true, upsert: true }
    ).lean();

    if (meetingId) {
      await Meeting.findOneAndUpdate(
        { meetingId },
        {
          $push: {
            feedback: {
              applicationUserId: userId,
              summary: summary || "",
              recommendation: recommendation || "",
              notes: notes || "",
              createdAt: new Date(),
            },
          },
        }
      ).catch(() => {});
    }

    return res.json({ success: true, application: updated });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Server error" });
  }
}

export async function respondToInterview(req, res) {
  try {
    const { meetingId } = req.params;
    const { status } = req.body || {};
    if (!["accepted", "declined"].includes(status)) {
      return res.status(400).json({ message: "Invalid response status" });
    }
    const meeting = await Meeting.findOne({ meetingId });
    if (!meeting) return res.status(404).json({ message: "Meeting not found" });

    const participant = meeting.participants.find(
      (entry) => String(entry.userId) === String(req.user._id) || entry.email === req.user.email
    );
    if (!participant) return res.status(403).json({ message: "Not a meeting participant" });
    participant.status = status;
    await meeting.save();

    await createEmployerNotification({
      recipient: meeting.scheduledBy,
      sender: req.user._id,
      jobId: meeting.jobId,
      message: `${req.user.username || req.user.email} ${status} the interview invitation.`,
      type: "interview_response",
    });

    return res.json({ success: true, meetingId, status });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Server error" });
  }
}

// Download user CV file stored in uploads/
export async function downloadCV(req, res) {
  try {
    const userId = req.params.userId;
    const user = await User.findById(userId).select('cv username');
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (!user.cv) return res.status(404).json({ message: 'CV not uploaded' });

    const filePath = path.join(process.cwd(), 'uploads', user.cv);
    return res.download(filePath, `${user.username}-cv${path.extname(user.cv)}`);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error' });
  }
}
