/**
 * AI Leave Letter Generator
 * Generates professional leave letters using AI templates
 * Can be extended to use OpenAI API or other AI services
 */

export interface LeaveLetterData {
  employeeName: string;
  employeeId?: string;
  designation?: string;
  managerName: string;
  managerEmail: string;
  leaveType: 'Sick Leave' | 'Casual Leave' | 'Earned Leave' | 'Compensatory Leave' | 'Leave Without Pay' | 'Other';
  startDate: string;
  endDate: string;
  numberOfDays: number;
  reason: string;
  additionalNotes?: string;
  date: string; // Date of application
}

/**
 * Generate a professional leave letter using AI/template
 */
export async function generateLeaveLetter(data: LeaveLetterData): Promise<string> {
  // For now, using a smart template-based approach
  // This can be replaced with actual AI API calls (OpenAI, etc.)
  
  const letter = generateLetterFromTemplate(data);
  
  // If you want to use actual AI, uncomment and configure:
  // return await generateWithAI(data);
  
  return letter;
}

/**
 * Generate leave letter from template (smart template-based)
 */
function generateLetterFromTemplate(data: LeaveLetterData): string {
  const {
    employeeName,
    employeeId,
    designation,
    managerName,
    leaveType,
    startDate,
    endDate,
    numberOfDays,
    reason,
    additionalNotes,
    date
  } = data;

  // Format dates
  const formattedStartDate = formatDate(startDate);
  const formattedEndDate = formatDate(endDate);
  const formattedApplicationDate = formatDate(date);

  // Generate professional greeting based on context
  const greeting = generateGreeting(managerName);
  
  // Generate professional reason explanation
  const reasonExplanation = generateReasonExplanation(reason, leaveType);
  
  // Generate closing based on leave type
  const closing = generateClosing(leaveType, numberOfDays);

  const letter = `
Subject: Application for ${leaveType}

${greeting}

I am writing to formally request ${leaveType.toLowerCase()} for ${numberOfDays} ${numberOfDays === 1 ? 'day' : 'days'}${numberOfDays > 1 ? ` from ${formattedStartDate} to ${formattedEndDate}` : ` on ${formattedStartDate}`}.

${reasonExplanation}

${additionalNotes ? `Additional Information:\n${additionalNotes}\n\n` : ''}I have ensured that all my pending tasks are completed or delegated to ensure a smooth workflow during my absence. I will be available for any urgent matters via email if required.

I kindly request your approval for this leave application. I will make sure to complete any pending work before my leave begins.

Thank you for considering my request.

${closing}

${employeeName}${employeeId ? `\nEmployee ID: ${employeeId}` : ''}${designation ? `\n${designation}` : ''}

Date: ${formattedApplicationDate}
  `.trim();

  return letter;
}

/**
 * Generate professional greeting
 */
function generateGreeting(managerName: string): string {
  const nameParts = managerName.split(' ');
  const firstName = nameParts[0];
  
  return `Dear ${managerName},`;
}

/**
 * Generate professional reason explanation
 */
function generateReasonExplanation(reason: string, leaveType: string): string {
  const reasonLower = reason.toLowerCase();
  
  // Smart context-aware explanations
  if (leaveType === 'Sick Leave') {
    if (reasonLower.includes('fever') || reasonLower.includes('illness') || reasonLower.includes('sick')) {
      return `I am writing to inform you that I am unwell and require medical attention. ${reason.charAt(0).toUpperCase() + reason.slice(1)}. Due to this, I will not be able to attend work during the mentioned period.`;
    }
    return `I am unwell and require medical attention. ${reason.charAt(0).toUpperCase() + reason.slice(1)}. I will not be able to attend work during this period.`;
  }
  
  if (leaveType === 'Casual Leave' || leaveType === 'Earned Leave') {
    if (reasonLower.includes('personal') || reasonLower.includes('family') || reasonLower.includes('urgent')) {
      return `I need to take this leave due to ${reason.toLowerCase()}. This is an important personal matter that requires my attention.`;
    }
    if (reasonLower.includes('vacation') || reasonLower.includes('holiday') || reasonLower.includes('trip')) {
      return `I would like to take this leave for ${reason.toLowerCase()}. I have planned this in advance to ensure minimal disruption to work.`;
    }
    return `I need to take this leave due to ${reason.toLowerCase()}. I have ensured that all my responsibilities are properly handled during my absence.`;
  }
  
  // Default professional explanation
  return `Reason for leave: ${reason.charAt(0).toUpperCase() + reason.slice(1)}.`;
}

/**
 * Generate professional closing
 */
function generateClosing(leaveType: string, numberOfDays: number): string {
  if (leaveType === 'Sick Leave') {
    return 'I will keep you updated on my health status and will return to work as soon as I am fit.';
  }
  
  if (numberOfDays > 5) {
    return 'I will ensure a smooth handover of my responsibilities before my leave begins.';
  }
  
  return 'Looking forward to your approval.';
}

/**
 * Format date to readable format
 */
function formatDate(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'Asia/Kolkata'
  });
}

/**
 * Generate leave letter using AI API (OpenAI, etc.)
 * Uncomment and configure when ready to use actual AI
 */
/*
async function generateWithAI(data: LeaveLetterData): Promise<string> {
  const prompt = `Generate a professional leave letter application with the following details:
- Employee Name: ${data.employeeName}
- Manager Name: ${data.managerName}
- Leave Type: ${data.leaveType}
- Dates: ${data.startDate} to ${data.endDate}
- Number of Days: ${data.numberOfDays}
- Reason: ${data.reason}
${data.additionalNotes ? `- Additional Notes: ${data.additionalNotes}` : ''}

Generate a formal, professional leave letter in a business-appropriate tone.`;

  // Example with OpenAI (you'll need to install openai package)
  // const { OpenAI } = require('openai');
  // const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  // const response = await openai.chat.completions.create({
  //   model: "gpt-3.5-turbo",
  //   messages: [{ role: "user", content: prompt }],
  // });
  // return response.choices[0].message.content;

  // Fallback to template
  return generateLetterFromTemplate(data);
}
*/

/**
 * Calculate number of days between two dates (excluding weekends)
 */
export function calculateWorkingDays(startDate: string, endDate: string): number {
  const start = new Date(startDate);
  const end = new Date(endDate);
  let count = 0;
  const current = new Date(start);
  
  while (current <= end) {
    const dayOfWeek = current.getDay();
    if (dayOfWeek !== 0 && dayOfWeek !== 6) { // Not Sunday or Saturday
      count++;
    }
    current.setDate(current.getDate() + 1);
  }
  
  return count;
}

