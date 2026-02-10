import { sendLeaveLetterEmail } from "../utils/email.js";
import { badRequest, ok, serverError, notFound } from "../utils/response.js";
import { Validators } from "../utils/validators.js";

export async function sendLeaveLetter(req, res) {
  const data = req.body || {};
  const { to, subject, letter, employeeName, employeeId, designation } = data;
  if (!to || !subject || !letter || !employeeName) {
    return badRequest(res, "Missing required fields: to, subject, letter, and employeeName are required");
  }
  if (!Validators.validateEmail(to)) return badRequest(res, "Invalid recipient email format");

  try {
    const sent = await sendLeaveLetterEmail(to, subject, letter, employeeName, employeeId, designation);
    if (sent) return ok(res, { success: true, message: "Leave letter sent successfully" });
    return serverError(res, "Failed to send email. Please check email configuration.");
  } catch (err) {
    return serverError(res, "An error occurred while sending the email");
  }
}
