import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { format } from "date-fns"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Format a date to a readable string
 * @param date The date to format
 * @returns A formatted date string like "Monday, January 1, 2023"
 */
export function formatDate(date: Date): string {
  return format(date, "MMMM d, yyyy");
}

/**
 * Format a time to a readable string
 * @param date The date/time to format
 * @returns A formatted time string like "2:30 PM"
 */
export function formatTime(date: Date): string {
  return format(date, "h:mm a");
}

/**
 * Format a date and time to a readable string
 * @param date The date to format
 * @returns A formatted date and time string like "Jan 1, 2023, 2:30 PM"
 */
export function formatDateTime(date: Date): string {
  return format(date, "MMM d, yyyy, h:mm a");
}

/**
 * Get the status of an appointment based on its times and current status
 * @param startTime The start time of the appointment
 * @param endTime The end time of the appointment
 * @param status The current status of the appointment
 * @returns The computed status of the appointment
 */
export function getAppointmentStatus(
  startTime: Date,
  endTime: Date,
  status: string
): 'upcoming' | 'active' | 'completed' | 'cancelled' {
  if (status === 'cancelled') {
    return 'cancelled';
  }
  
  const now = new Date();
  
  if (now < startTime) {
    return 'upcoming';
  } else if (now >= startTime && now <= endTime) {
    return 'active';
  } else {
    return 'completed';
  }
}
