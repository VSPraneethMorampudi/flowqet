/**
 * Timezone utilities for India (Asia/Kolkata)
 */

/**
 * Get current date/time in India timezone
 */
export function getIndiaTime(): Date {
  const now = new Date();
  return new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
}

/**
 * Format date to India timezone string
 */
export function formatIndiaTime(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  });
}

/**
 * Format date to India date string (YYYY-MM-DD)
 */
export function formatIndiaDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).split('/').reverse().join('-');
}

/**
 * Convert UTC date to India timezone Date object
 * Note: JavaScript Date is always UTC internally, this adjusts for display
 */
export function toIndiaTime(date: Date | string): Date {
  const d = typeof date === 'string' ? new Date(date) : date;
  const indiaTimeString = d.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' });
  return new Date(indiaTimeString);
}

/**
 * Format date in India timezone using locale string
 * Compatible with date-fns format patterns
 */
export function formatIndiaLocale(
  date: Date | string,
  options: Intl.DateTimeFormatOptions = {}
): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    ...options
  });
}

/**
 * Format date and time in India timezone
 */
export function formatIndiaDateTime(
  date: Date | string,
  options: Intl.DateTimeFormatOptions = {}
): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    ...options
  });
}

/**
 * Get India timezone offset in minutes
 */
export function getIndiaTimezoneOffset(): number {
  // India Standard Time (IST) is UTC+5:30
  return 330; // 5 hours 30 minutes in minutes
}

/**
 * Set default timezone to India for date operations
 * This is called on app initialization
 */
export function setIndiaTimezone(): void {
  // Set timezone in Intl.DateTimeFormat
  if (typeof Intl !== 'undefined' && Intl.DateTimeFormat) {
    // This sets the default timezone context
    // Note: JavaScript Date objects are always in UTC internally
    // This is a helper to format dates in India timezone
    // The actual formatting happens in the utility functions above
  }
}

/**
 * Format time in India timezone (hh:mm a format)
 * Compatible with date-fns format patterns for time display
 * This function properly handles times stored in database (assumed to be in IST)
 */
export function formatIndiaTimeOnly(date: Date | string): string {
  if (!date) return '';
  
  let d: Date;
  if (typeof date === 'string') {
    // If the string doesn't have timezone info, assume it's in IST
    // MySQL DATETIME doesn't include timezone, so we treat it as IST
    if (!date.includes('T') && !date.includes('Z') && !date.includes('+')) {
      // Format: "YYYY-MM-DD HH:MM:SS" - treat as IST
      // Parse the date string and create a Date object assuming IST
      const dateTimeStr = date.replace(' ', 'T') + '+05:30'; // Add IST offset
      d = new Date(dateTimeStr);
    } else if (date.includes('T') && !date.includes('Z') && !date.includes('+')) {
      // Format: "YYYY-MM-DDTHH:MM:SS" - add IST offset
      d = new Date(date + '+05:30');
    } else {
      d = new Date(date);
    }
  } else {
    d = date;
  }
  
  // Format in IST
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });
}

/**
 * Convert a date string from database (IST) to a Date object for datetime-local input
 * This ensures the time is correctly displayed in IST when editing
 */
export function toIndiaDateTimeLocal(date: Date | string): string {
  if (!date) return '';
  
  let d: Date;
  if (typeof date === 'string') {
    // If the string doesn't have timezone info, assume it's in IST
    if (!date.includes('T') && !date.includes('Z') && !date.includes('+')) {
      // Format: "YYYY-MM-DD HH:MM:SS" - treat as IST
      const dateTimeStr = date.replace(' ', 'T') + '+05:30';
      d = new Date(dateTimeStr);
    } else if (date.includes('T') && !date.includes('Z') && !date.includes('+')) {
      d = new Date(date + '+05:30');
    } else {
      d = new Date(date);
    }
  } else {
    d = date;
  }
  
  // Get IST time components
  const year = d.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', year: 'numeric' });
  const month = d.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', month: '2-digit' });
  const day = d.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit' });
  const hour = d.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', hour12: false });
  const minute = d.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', minute: '2-digit' });
  
  return `${year}-${month}-${day}T${hour.padStart(2, '0')}:${minute.padStart(2, '0')}`;
}

/**
 * Convert a datetime-local value to IST datetime string for database
 */
export function fromIndiaDateTimeLocal(dateTimeLocal: string): string {
  if (!dateTimeLocal) return '';
  
  // datetime-local gives us local time, but we want IST
  // Create date assuming the input is in IST
  const d = new Date(dateTimeLocal);
  
  // Format as IST datetime string for database
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hour = String(d.getHours()).padStart(2, '0');
  const minute = String(d.getMinutes()).padStart(2, '0');
  const second = String(d.getSeconds()).padStart(2, '0');
  
  return `${year}-${month}-${day} ${hour}:${minute}:${second}`;
}

/**
 * Format date and time in India timezone using date-fns compatible format
 * Returns a Date object adjusted to IST for use with date-fns format function
 */
export function toIndiaDate(date: Date | string): Date {
  const d = typeof date === 'string' ? new Date(date) : date;
  // Get the time in IST as a string
  const istString = d.toLocaleString('en-US', { 
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });
  // Parse it back to a Date object
  // Format: "MM/DD/YYYY, HH:MM:SS"
  const [datePart, timePart] = istString.split(', ');
  const [month, day, year] = datePart.split('/');
  const [hour, minute, second] = timePart.split(':');
  return new Date(parseInt(year), parseInt(month) - 1, parseInt(day), parseInt(hour), parseInt(minute), parseInt(second));
}