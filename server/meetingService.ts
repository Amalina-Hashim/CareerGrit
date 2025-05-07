import { v4 as uuidv4 } from 'uuid';
import jwt from 'jsonwebtoken';

const JITSI_DOMAIN = 'meet.jit.si'; // The public Jitsi Meet server
const JWT_SECRET = process.env.JWT_SECRET || 'career-grit-secret-key'; // Use the same JWT secret as for auth

/**
 * Generate a unique meeting link for an appointment
 * This creates a unique room name based on the appointment details
 * @param appointmentId The ID of the appointment
 * @param meetingType The type of meeting
 * @returns A meeting URL that can be used to join a Jitsi Meet session
 */
export function generateMeetingLink(appointmentId: number, meetingType: string = 'coaching'): string {
  // Create a room name that's unique to this appointment but predictable
  const roomName = `career_grit_${meetingType}_${appointmentId}_${uuidv4().substring(0, 8)}`;
  
  // Create the meeting URL
  const meetingUrl = `https://${JITSI_DOMAIN}/${roomName}`;
  
  return meetingUrl;
}

/**
 * Generate a JWT token for secure Jitsi Meet rooms (optional)
 * This is for more advanced setups with secure rooms
 * Not used in the basic implementation
 */
export function generateJitsiToken(
  roomName: string, 
  userId: number, 
  displayName: string, 
  expiresIn: number = 3600 // 1 hour
): string {
  const payload = {
    room: roomName,
    sub: `career-grit-${userId}`,
    iss: 'career-grit',
    aud: 'career-grit-app',
    exp: Math.floor(Date.now() / 1000) + expiresIn,
    nbf: Math.floor(Date.now() / 1000),
    context: {
      user: {
        id: userId.toString(),
        name: displayName,
      },
    },
  };

  return jwt.sign(payload, JWT_SECRET);
}

/**
 * Check if a meeting is accessible (if it's happening now or within a time window)
 * @param appointmentStartTime The start time of the appointment
 * @param appointmentEndTime The end time of the appointment
 * @param bufferMinutes How many minutes before and after the meeting to allow access
 * @returns Boolean indicating if the meeting is currently accessible
 */
export function isMeetingAccessible(
  appointmentStartTime: Date, 
  appointmentEndTime: Date, 
  bufferMinutes: number = 15
): boolean {
  const now = new Date();
  
  // Convert appointment times to Date objects if they're strings
  const startTime = appointmentStartTime instanceof Date 
    ? appointmentStartTime 
    : new Date(appointmentStartTime);
    
  const endTime = appointmentEndTime instanceof Date 
    ? appointmentEndTime 
    : new Date(appointmentEndTime);
  
  // Allow joining 15 minutes before and up to 30 minutes after the meeting
  const earliestJoinTime = new Date(startTime);
  earliestJoinTime.setMinutes(startTime.getMinutes() - bufferMinutes);
  
  const latestJoinTime = new Date(endTime);
  latestJoinTime.setMinutes(endTime.getMinutes() + bufferMinutes * 2);
  
  return now >= earliestJoinTime && now <= latestJoinTime;
}