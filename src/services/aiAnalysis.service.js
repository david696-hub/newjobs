// AI ANALYSIS SERVICE - Video bio and profile analysis using OpenAI
// This service extracts skills, personality traits, and job preferences from user video bios
// Integrates with OpenAI API for natural language processing and content analysis
import OpenAI from 'openai';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

// Lazy initializer for OpenAI client to avoid crashing if key is missing at import time
let openaiClient = null;
const getOpenAI = () => {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;
  if (!openaiClient) {
    openaiClient = new OpenAI({ apiKey });
  }
  return openaiClient;
};

/**
 * ANALYZE VIDEO BIO CONTENT
 * Purpose: Extract professional insights from user's video bio
 * Input: Video file path or transcript text
 * Output: Structured analysis with skills, traits, and preferences
 */
export const analyzeVideoBio = async (videoPath, transcript = null) => {
  try {
    // Ensure OpenAI credentials exist
    const openai = getOpenAI();
    if (!openai) {
      console.warn('OPENAI_API_KEY not set. Skipping analyzeVideoBio and returning null.');
      return null;
    }

    let analysisText = transcript;

    // If no transcript provided, we'll use the video file directly
    // Note: For production, you might want to use speech-to-text first
    if (!transcript && videoPath) {
      // For now, we'll return a placeholder - in production you'd use Whisper API
      analysisText = "Please provide transcript or implement speech-to-text";
    }

    if (!analysisText) {
      throw new Error('No content to analyze');
    }

    // AI PROMPT FOR COMPREHENSIVE ANALYSIS
    const analysisPrompt = `
    Analyze the following professional video bio transcript and extract structured insights:

    Transcript: "${analysisText}"

    Please provide a JSON response with the following structure:
    {
      "technicalSkills": ["skill1", "skill2", ...],
      "softSkills": ["communication", "leadership", ...],
      "industries": ["technology", "finance", ...],
      "jobRoles": ["software engineer", "project manager", ...],
      "experienceLevel": "entry|mid|senior|executive",
      "personalityTraits": ["analytical", "creative", "collaborative", ...],
      "communicationStyle": "formal|casual|enthusiastic|professional",
      "careerGoals": ["goal1", "goal2", ...],
      "workPreferences": {
        "remoteWork": true|false,
        "teamSize": "small|medium|large",
        "workStyle": "independent|collaborative|mixed"
      },
      "confidence": 0.0-1.0,
      "summary": "Brief professional summary based on video"
    }

    Focus on extracting actionable insights for job matching. Be specific with skills and avoid generic terms.
    `;

    // CALL OPENAI API FOR ANALYSIS
    const completion = await openai.chat.completions.create({
      model: "gpt-3.5-turbo", // Use available model instead of gpt-4
      messages: [
        {
          role: "system",
          content: "You are an expert HR analyst specializing in professional profile analysis. Extract specific, actionable insights for job matching."
        },
        {
          role: "user",
          content: analysisPrompt
        }
      ],
      temperature: 0.3, // Lower temperature for more consistent results
      max_tokens: 1500
    });

    // PARSE AND VALIDATE RESPONSE
    const analysisResult = JSON.parse(completion.choices[0].message.content);

    // Add metadata
    analysisResult.analyzedAt = new Date();
    analysisResult.analysisVersion = "1.0";

    return analysisResult;

  } catch (error) {
    console.error('Video bio analysis error:', error);
    // Return null instead of throwing to prevent crashes
    return null;
  }
};

/**
 * ANALYZE PROFILE TEXT CONTENT
 * Purpose: Extract insights from user's written profile information
 * Input: User profile data (bio, experience, education)
 * Output: Enhanced profile insights
 */
export const analyzeProfileContent = async (profileData) => {
  try {
    // Ensure OpenAI credentials exist
    const openai = getOpenAI();
    if (!openai) {
      console.warn('OPENAI_API_KEY not set. Skipping analyzeProfileContent and returning null.');
      return null;
    }

    const { bio, experience = [], education = [], headline } = profileData;

    // Combine all text content for analysis
    const combinedText = [
      headline || '',
      bio || '',
      ...experience.map(exp => `${exp.title} at ${exp.company}: ${exp.duration}`),
      ...education.map(edu => `${edu.degree} from ${edu.school} (${edu.year})`)
    ].filter(text => text.trim()).join('\n');

    if (!combinedText.trim()) {
      return null; // No content to analyze
    }

    const profilePrompt = `
    Analyze this professional profile and extract structured insights:

    Profile Content:
    ${combinedText}

    Provide JSON response:
    {
      "extractedSkills": ["skill1", "skill2", ...],
      "industryExpertise": ["industry1", "industry2", ...],
      "careerProgression": "junior|growing|experienced|senior|executive",
      "specializations": ["specialization1", "specialization2", ...],
      "professionalFocus": "technical|managerial|creative|analytical|sales",
      "keyStrengths": ["strength1", "strength2", ...],
      "suggestedJobTitles": ["title1", "title2", ...],
      "confidenceScore": 0.0-1.0
    }
    `;

    const completion = await openai.chat.completions.create({
      model: "gpt-3.5-turbo",
      messages: [
        {
          role: "system", 
          content: "You are an expert career counselor. Analyze profiles to extract job-relevant insights."
        },
        {
          role: "user",
          content: profilePrompt
        }
      ],
      temperature: 0.2,
      max_tokens: 800
    });

    return JSON.parse(completion.choices[0].message.content);

  } catch (error) {
    console.error('Profile analysis error:', error);
    return null; // Return null on error, don't break the flow
  }
};

/**
 * GENERATE JOB MATCH SCORE USING AI
 * Purpose: Use AI to calculate sophisticated job-user compatibility
 * Input: User profile data and job posting data
 * Output: Detailed match score with reasoning
 */
export const calculateAIJobMatch = async (userProfile, jobData) => {
  try {
    // Ensure OpenAI credentials exist
    const openai = getOpenAI();
    if (!openai) {
      console.warn('OPENAI_API_KEY not set. Skipping calculateAIJobMatch and returning null.');
      return null;
    }

    const matchPrompt = `
    Calculate job match compatibility between this user and job posting:

    USER PROFILE:
    - Skills: ${userProfile.technicalSkills?.join(', ') || 'Not specified'}
    - Experience: ${userProfile.experience?.map(e => e.title).join(', ') || 'Not specified'}
    - Industry Background: ${userProfile.industries?.join(', ') || 'Not specified'}
    - Career Level: ${userProfile.experienceLevel || 'Not specified'}
    - Work Preferences: Remote=${userProfile.workPreferences?.remoteWork}, Style=${userProfile.workPreferences?.workStyle}

    JOB POSTING:
    - Title: ${jobData.title}
    - Company: ${jobData.company}
    - Required Skills: ${jobData.skills?.join(', ') || 'Not specified'}
    - Experience Level: ${jobData.experienceLevel}
    - Remote: ${jobData.remote}
    - Category: ${jobData.category}
    - Description: ${jobData.description.substring(0, 300)}...

    Provide JSON response:
    {
      "overallScore": 0-100,
      "skillsMatch": 0-100,
      "experienceMatch": 0-100,
      "cultureMatch": 0-100,
      "locationMatch": 0-100,
      "matchReasons": ["reason1", "reason2", ...],
      "concerns": ["concern1", "concern2", ...],
      "recommendation": "highly_recommended|recommended|consider|not_recommended"
    }
    `;

    const completion = await openai.chat.completions.create({
      model: "gpt-3.5-turbo",
      messages: [
        {
          role: "system",
          content: "You are an expert job matching specialist. Provide accurate compatibility scores."
        },
        {
          role: "user", 
          content: matchPrompt
        }
      ],
      temperature: 0.1,
      max_tokens: 600
    });

    return JSON.parse(completion.choices[0].message.content);

  } catch (error) {
    console.error('AI job match calculation error:', error);
    return null;
  }
};

/**
 * EXTRACT SKILLS FROM TEXT
 * Purpose: Extract technical and soft skills from any text content
 * Input: Text content (job description, resume, etc.)
 * Output: Categorized skills array
 */
export const extractSkillsFromText = async (textContent) => {
  try {
    // Ensure OpenAI credentials exist
    const openai = getOpenAI();
    if (!openai) {
      console.warn('OPENAI_API_KEY not set. Skipping extractSkillsFromText and returning empty arrays.');
      return {
        technicalSkills: [],
        softSkills: [],
        certifications: [],
        domains: []
      };
    }

    const skillsPrompt = `
    Extract all technical and soft skills mentioned in this text:

    Text: "${textContent}"

    Return JSON:
    {
      "technicalSkills": ["programming language", "framework", "tool", ...],
      "softSkills": ["communication", "leadership", "problem-solving", ...],
      "certifications": ["AWS", "PMP", "Google Analytics", ...],
      "domains": ["machine learning", "web development", "data analysis", ...]
    }

    Be specific and avoid generic terms. Only include skills explicitly mentioned or strongly implied.
    `;

    const completion = await openai.chat.completions.create({
      model: "gpt-3.5-turbo",
      messages: [
        {
          role: "system",
          content: "You are a skills extraction specialist. Identify specific, job-relevant skills."
        },
        {
          role: "user",
          content: skillsPrompt
        }
      ],
      temperature: 0.2,
      max_tokens: 500
    });

    return JSON.parse(completion.choices[0].message.content);

  } catch (error) {
    console.error('Skills extraction error:', error);
    return {
      technicalSkills: [],
      softSkills: [],
      certifications: [],
      domains: []
    };
  }
};

/**
 * SPEECH TO TEXT CONVERSION
 * Purpose: Convert video/audio to text for analysis
 * Input: Audio/video file path
 * Output: Transcript text
 */
export const convertSpeechToText = async (audioPath) => {
  try {
    // Ensure OpenAI credentials exist
    const openai = getOpenAI();
    if (!openai) {
      console.warn('OPENAI_API_KEY not set. Skipping convertSpeechToText.');
      throw new Error('OPENAI_API_KEY not configured');
    }

    // Check if file exists
    if (!fs.existsSync(audioPath)) {
      throw new Error('Audio file not found');
    }

    // Use OpenAI Whisper API for speech-to-text
    const transcription = await openai.audio.transcriptions.create({
      file: fs.createReadStream(audioPath),
      model: "whisper-1",
      language: "en", // Can be made dynamic
      response_format: "json",
      temperature: 0.2
    });

    return {
      transcript: transcription.text,
      confidence: 0.9, // Whisper doesn't provide confidence, using default
      duration: null, // Would need to calculate from file
      language: "en"
    };

  } catch (error) {
    console.error('Speech to text conversion error:', error);
    throw new Error(`Failed to convert speech to text: ${error.message}`);
  }
};

export default {
  analyzeVideoBio,
  analyzeProfileContent,
  calculateAIJobMatch,
  extractSkillsFromText,
  convertSpeechToText
};
