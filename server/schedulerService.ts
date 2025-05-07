import { db } from "./db";
import {
  appointments,
  coachProfiles,
  users,
  insertAppointmentSchema,
} from "@shared/schema";
import { eq, and, gte, lte, ne, desc, sql } from "drizzle-orm";
import { z } from "zod";
import { format, addMinutes, addHours, parseISO, isValid } from "date-fns";

// Schema for validating appointment scheduling requests
export const scheduleAppointmentSchema = z.object({
  userId: z.number(),
  userProfileId: z.number().optional(),
  coachId: z.number().optional(),
  preferredDate: z.union([z.string(), z.date()]),
  sessionAgenda: z.string().optional(),
  meetingType: z.enum(["initial_assessment", "resume_review", "interview_prep", "job_search", "general"]).default("general"),
});

export type ScheduleAppointmentData = z.infer<typeof scheduleAppointmentSchema>;

/**
 * Get all available coaches that are approved
 */
export async function getAvailableCoaches(): Promise<any[]> {
  try {
    return db
      .select({
        id: coachProfiles.id,
        userId: coachProfiles.userId,
        firstName: users.firstName,
        lastName: users.lastName,
        email: users.email,
        bio: coachProfiles.bio,
        specialties: coachProfiles.specialties,
        availableDays: coachProfiles.availableDays,
        availableTimeStart: coachProfiles.availableTimeStart,
        availableTimeEnd: coachProfiles.availableTimeEnd,
        sessionDurationMinutes: coachProfiles.sessionDurationMinutes,
        maxDailyBookings: coachProfiles.maxDailyBookings,
      })
      .from(coachProfiles)
      .innerJoin(users, eq(coachProfiles.userId, users.id))
      .where(eq(coachProfiles.isApproved, true));
  } catch (error) {
    console.error("Error fetching available coaches:", error);
    return [];
  }
}

/**
 * Get time slots for a specific date for all available coaches
 */
export async function getAvailableTimeSlotsForDate(date: string): Promise<{
  date: string;
  availableCoaches: Array<{
    coachId: number;
    coachName: string;
    timeSlots: Array<{
      startTime: string;
      endTime: string;
    }>;
  }>;
}> {
  try {
    // Validate date format
    const parsedDate = parseISO(date);
    if (!isValid(parsedDate)) {
      throw new Error("Invalid date format");
    }
    
    // Get day of week (0-6, where 0 is Sunday)
    const dayOfWeek = parsedDate.getDay();
    
    // Get all approved coaches first, then filter by availability
    // This avoids type casting issues completely
    const allCoaches = await db
      .select({
        id: coachProfiles.id,
        userId: coachProfiles.userId,
        firstName: users.firstName,
        lastName: users.lastName,
        availableDays: coachProfiles.availableDays,
        availableTimeStart: coachProfiles.availableTimeStart,
        availableTimeEnd: coachProfiles.availableTimeEnd,
        sessionDurationMinutes: coachProfiles.sessionDurationMinutes,
        maxDailyBookings: coachProfiles.maxDailyBookings,
      })
      .from(coachProfiles)
      .innerJoin(users, eq(coachProfiles.userId, users.id))
      .where(eq(coachProfiles.isApproved, true));
      
    console.log(`Found ${allCoaches.length} approved coaches`);
    
    // Filter coaches available on this day
    const availableCoaches = allCoaches.filter(coach => {
      try {
        // Convert availableDays to a proper array if it's stored as JSON string
        let availableDays = coach.availableDays;
        if (typeof availableDays === 'string') {
          availableDays = JSON.parse(availableDays);
        }
        
        // Check if the day of week is in the available days
        return Array.isArray(availableDays) && availableDays.includes(dayOfWeek);
      } catch (err) {
        console.error(`Error checking availability for coach ${coach.id}:`, err);
        return false;
      }
    });
    
    // Start and end of the day
    const startOfDay = new Date(`${date}T00:00:00`);
    const endOfDay = new Date(`${date}T23:59:59`);
    
    // Get existing appointments for this date for all coaches
    const existingAppointments = await db
      .select({
        coachId: appointments.coachId,
        startTime: appointments.startTime,
        endTime: appointments.endTime,
      })
      .from(appointments)
      .where(
        and(
          gte(appointments.startTime, startOfDay),
          lte(appointments.endTime, endOfDay),
          ne(appointments.status, "canceled")
        )
      );
    
    // Organize appointments by coach
    const appointmentsByCoach: Record<number, Array<{ startTime: Date; endTime: Date }>> = {};
    
    for (const appointment of existingAppointments) {
      if (!appointmentsByCoach[appointment.coachId]) {
        appointmentsByCoach[appointment.coachId] = [];
      }
      
      appointmentsByCoach[appointment.coachId].push({
        startTime: appointment.startTime,
        endTime: appointment.endTime,
      });
    }
    
    // Generate available time slots for each coach
    const result = {
      date,
      availableCoaches: availableCoaches.map(coach => {
        const coachAppointments = appointmentsByCoach[coach.id] || [];
        const coachDailyBookings = coachAppointments.length;
        const maxBookings = coach.maxDailyBookings || 8; // Default to 8 if not set
        
        // Skip if coach has reached max daily bookings
        if (coachDailyBookings >= maxBookings) {
          return {
            coachId: coach.id,
            coachName: `${coach.firstName} ${coach.lastName}`,
            timeSlots: [],
          };
        }
        
        // Generate all potential time slots, using defaults if values are null
        const timeSlots = generateTimeSlots(
          date,
          coach.availableTimeStart || "09:00",
          coach.availableTimeEnd || "17:00",
          coach.sessionDurationMinutes || 30
        );
        
        // Filter out slots that overlap with existing appointments
        const availableSlots = timeSlots.filter(slot => {
          const slotStart = new Date(slot.startTime);
          const slotEnd = new Date(slot.endTime);
          
          // Check if this slot overlaps with any existing appointment
          return !coachAppointments.some(
            appt => 
              (slotStart <= appt.endTime && slotEnd >= appt.startTime)
          );
        });
        
        return {
          coachId: coach.id,
          coachName: `${coach.firstName} ${coach.lastName}`,
          timeSlots: availableSlots,
        };
      }),
    };
    
    // Filter out coaches with no available slots
    result.availableCoaches = result.availableCoaches.filter(
      coach => coach.timeSlots.length > 0
    );
    
    return result;
  } catch (error) {
    console.error("Error fetching available time slots:", error);
    return { date, availableCoaches: [] };
  }
}

/**
 * Generate time slots for a given date, start time, end time and duration
 * Automatically filters out slots in the past for the current day
 */
function generateTimeSlots(
  date: string,
  startTime: string,
  endTime: string,
  durationMinutes: number
): Array<{ startTime: string; endTime: string }> {
  const slots = [];
  
  // Parse start and end times
  const dateStart = new Date(`${date}T${startTime}`);
  const dateEnd = new Date(`${date}T${endTime}`);
  
  // Check if this is today to filter past slots
  const now = new Date();
  const today = now.toISOString().split('T')[0];
  const isToday = date === today;
  
  // For debugging
  if (isToday) {
    console.log(`Generating slots for today. Current time: ${now.toISOString()}`);
  }
  
  // Generate slots
  let slotStart = dateStart;
  
  while (addMinutes(slotStart, durationMinutes) <= dateEnd) {
    const slotEnd = addMinutes(slotStart, durationMinutes);
    
    // Skip slots that are in the past for today
    if (isToday && slotStart <= now) {
      // Skip this slot and move to next
      slotStart = addMinutes(slotStart, durationMinutes);
      continue;
    }
    
    slots.push({
      startTime: slotStart.toISOString(),
      endTime: slotEnd.toISOString(),
    });
    
    // Move to next slot
    slotStart = addMinutes(slotStart, durationMinutes);
  }
  
  return slots;
}

/**
 * Find next available coach using round-robin scheduling
 */
export async function findNextAvailableCoach(
  data: ScheduleAppointmentData
): Promise<{
  coach: any;
  startTime: Date;
  endTime: Date;
} | null> {
  try {
    // Parse preferred date
    const preferredDate = new Date(data.preferredDate);
    const dateString = format(preferredDate, "yyyy-MM-dd");
    
    // Get available slots for the date
    const availableSlots = await getAvailableTimeSlotsForDate(dateString);
    
    if (!availableSlots.availableCoaches.length) {
      return null;
    }
    
    // If specific coach is requested, check if they're available
    if (data.coachId) {
      const requestedCoach = availableSlots.availableCoaches.find(
        coach => coach.coachId === data.coachId
      );
      
      if (requestedCoach && requestedCoach.timeSlots.length > 0) {
        const firstSlot = requestedCoach.timeSlots[0];
        
        // Get full coach details
        const coach = await db
          .select()
          .from(coachProfiles)
          .where(eq(coachProfiles.id, data.coachId))
          .then(coaches => coaches[0]);
        
        return {
          coach,
          startTime: new Date(firstSlot.startTime),
          endTime: new Date(firstSlot.endTime),
        };
      }
      
      // If requested coach is not available, fall back to round-robin
    }
    
    // Get most recently assigned coach
    const lastAppointment = await db
      .select()
      .from(appointments)
      .orderBy(desc(appointments.createdAt))
      .limit(1)
      .then(appts => appts[0]);
    
    let lastAssignedCoachId = lastAppointment?.coachId || 0;
    
    // Find the next coach in the rotation
    let nextCoach = null;
    let found = false;
    
    // First try: check if there's a coach after the last assigned one
    for (const coach of availableSlots.availableCoaches) {
      if (found) {
        nextCoach = coach;
        break;
      }
      
      if (coach.coachId === lastAssignedCoachId) {
        found = true;
      }
    }
    
    // If not found or last coach was the last in the list, start from the beginning
    if (!nextCoach) {
      nextCoach = availableSlots.availableCoaches[0];
    }
    
    if (!nextCoach || !nextCoach.timeSlots.length) {
      return null;
    }
    
    // Use the first available slot
    const firstSlot = nextCoach.timeSlots[0];
    
    // Get full coach details
    const coach = await db
      .select()
      .from(coachProfiles)
      .where(eq(coachProfiles.id, nextCoach.coachId))
      .then(coaches => coaches[0]);
    
    return {
      coach,
      startTime: new Date(firstSlot.startTime),
      endTime: new Date(firstSlot.endTime),
    };
  } catch (error) {
    console.error("Error finding next available coach:", error);
    return null;
  }
}

/**
 * Schedule an appointment with round-robin coach assignment
 */
export async function scheduleAppointment(
  data: ScheduleAppointmentData
): Promise<any | null> {
  try {
    // Find an available coach and time slot
    const nextAvailable = await findNextAvailableCoach(data);
    
    if (!nextAvailable) {
      return null;
    }
    
    // Create the appointment
    const appointmentData = {
      userId: data.userId,
      coachId: nextAvailable.coach.id,
      userProfileId: data.userProfileId,
      startTime: nextAvailable.startTime,
      endTime: nextAvailable.endTime,
      sessionAgenda: data.sessionAgenda || "Initial career assessment",
      meetingType: data.meetingType,
      status: "scheduled" as const,
    };
    
    const [appointment] = await db
      .insert(appointments)
      .values([appointmentData])
      .returning();
    
    return appointment;
  } catch (error) {
    console.error("Error scheduling appointment:", error);
    return null;
  }
}

/**
 * Update coach availability settings
 */
export async function updateCoachAvailability(
  coachId: number,
  availableDays: number[],
  availableTimeStart: string,
  availableTimeEnd: string,
  sessionDurationMinutes: number,
  maxDailyBookings: number
): Promise<any | null> {
  try {
    // Update coach profile with new availability settings
    const [updatedCoach] = await db
      .update(coachProfiles)
      .set({
        availableDays,
        availableTimeStart,
        availableTimeEnd,
        sessionDurationMinutes,
        maxDailyBookings,
      })
      .where(eq(coachProfiles.id, coachId))
      .returning();
    
    return updatedCoach;
  } catch (error) {
    console.error("Error updating coach availability:", error);
    return null;
  }
}