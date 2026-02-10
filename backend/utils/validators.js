export const Validators = {
  validateEmail(email) {
    if (!email) return false;
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
  },
  validatePassword(password) {
    if (!password || password.length < 8) return false;
    return /[A-Za-z]/.test(password) && /[0-9]/.test(password);
  },
  sanitizeString(input) {
    if (input === null || input === undefined) return null;
    return String(input).trim().replace(/[<>]/g, "");
  },
  validateRole(role) {
    return ["Admin", "Auditor", "Manager", "TeamLead", "Member"].includes(role);
  },
  validateStatus(status) {
    return ["active", "pending", "suspended"].includes(status);
  },
  validateTicketStatus(status) {
    return ["Backlog", "In Progress", "In Review", "Blocked", "Done"].includes(status);
  },
  validateTicketPriority(priority) {
    return ["Low", "Medium", "High", "Critical"].includes(priority);
  },
  validateTicketType(type) {
    return ["Task", "Bug", "Story"].includes(type);
  },
  validateId(id) {
    if (!id) return false;
    return /^[a-zA-Z0-9_-]+$/.test(id);
  },
  validatePhoneNumber(phone) {
    if (!phone) return true;
    const cleaned = String(phone).replace(/[\s\-()]/g, "");
    return /^\d{10,15}$/.test(cleaned);
  },
  sanitizeStringArray(arr) {
    if (!Array.isArray(arr)) return [];
    return arr.map((v) => Validators.sanitizeString(v));
  },
  validateRequired(data, requiredFields) {
    const missing = [];
    for (const field of requiredFields) {
      if (data[field] === undefined || data[field] === null || data[field] === "") {
        missing.push(field);
      }
    }
    return missing;
  },
};
