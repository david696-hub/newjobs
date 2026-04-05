import React from 'react';
import MeetingLinkCard from '../components/MeetingLinkCard';

// Regular expression to detect meeting URLs
const MEETING_URL_REGEX = /https?:\/\/[^\s]+\/video-room\/[^\s?]+/gi;

// Function to detect if text contains meeting URLs
export const containsMeetingUrls = (text) => {
  if (!text || typeof text !== 'string') return false;
  return MEETING_URL_REGEX.test(text);
};

// Function to extract meeting URLs from text
export const extractMeetingUrls = (text) => {
  if (!text || typeof text !== 'string') return [];
  const matches = text.match(MEETING_URL_REGEX);
  return matches || [];
};

// Function to render text with meeting URLs replaced by MeetingLinkCard components
export const renderTextWithMeetingCards = (text, className = "") => {
  if (!text || typeof text !== 'string') return text;
  
  // Split text by meeting URLs while preserving the URLs
  const parts = text.split(MEETING_URL_REGEX);
  const urls = extractMeetingUrls(text);
  
  if (urls.length === 0) {
    // No meeting URLs found, return original text
    return <span>{text}</span>;
  }
  
  const elements = [];
  let urlIndex = 0;
  
  for (let i = 0; i < parts.length; i++) {
    // Add text part if it's not empty
    if (parts[i]) {
      elements.push(
        <span key={`text-${i}`}>
          {parts[i]}
        </span>
      );
    }
    
    // Add meeting card if there's a corresponding URL
    if (urlIndex < urls.length) {
      elements.push(
        <MeetingLinkCard 
          key={`meeting-${urlIndex}`}
          meetingUrl={urls[urlIndex]}
          className={`my-3 ${className}`}
        />
      );
      urlIndex++;
    }
  }
  
  return <div className="space-y-2">{elements}</div>;
};

// Function to process post content and replace meeting URLs
export const processPostContent = (content, className = "") => {
  if (!content) return null;
  
  // Split content by paragraphs
  const paragraphs = content.split('\n').filter(p => p.trim());
  
  return paragraphs.map((paragraph, index) => {
    if (containsMeetingUrls(paragraph)) {
      return (
        <div key={index} className="mb-4">
          {renderTextWithMeetingCards(paragraph, className)}
        </div>
      );
    } else {
      return (
        <p key={index} className="mb-3">
          {paragraph}
        </p>
      );
    }
  });
};

// Function to replace meeting URLs in message content
export const processMessageContent = (content, className = "") => {
  if (!content) return content;
  
  if (containsMeetingUrls(content)) {
    return renderTextWithMeetingCards(content, className);
  }
  
  return <span>{content}</span>;
};

// Function to check if a URL is a meeting URL
export const isMeetingUrl = (url) => {
  if (!url || typeof url !== 'string') return false;
  return MEETING_URL_REGEX.test(url);
};

// Function to normalize meeting URL (remove query params, fragments)
export const normalizeMeetingUrl = (url) => {
  if (!url || typeof url !== 'string') return url;
  
  try {
    const urlObj = new URL(url);
    // Keep only the pathname for meeting URLs
    if (urlObj.pathname.includes('/video-room/')) {
      return `${urlObj.origin}${urlObj.pathname}`;
    }
    return url;
  } catch (e) {
    return url;
  }
};

// Function to get meeting ID from URL
export const getMeetingIdFromUrl = (url) => {
  if (!url || typeof url !== 'string') return null;
  
  const match = url.match(/\/video-room\/([^/?]+)/);
  return match ? match[1] : null;
};
