export type Role = "Admin" | "Auditor" | "Manager" | "TeamLead" | "Member";

export type TicketStatus = string; // Now dynamic
export type TicketPriority = string; // Now dynamic
export type TicketType = string; // Now dynamic

export interface WorkflowSettings {
  statuses: string[];
  priorities: string[];
  types: string[];
}

export interface RolePermissions {
  canCreateUser: boolean;
  canEditUser: boolean;
  canDeleteUser: boolean;
  canCreateProject: boolean;
  canEditProject: boolean;
  canDeleteProject: boolean;
  canViewAllProjects: boolean;
  canCreateTicket: boolean;
  canEditTicket: boolean;
  canDeleteTicket: boolean;
  canAssignTicket: boolean;
  canViewAllTickets: boolean;
  canManageTeams: boolean;
  canViewAllTeams: boolean;
  canEditSystemSettings: boolean;
  canEditWorkflowSettings: boolean;
  canViewAdminDashboard: boolean;
  canViewManagerDashboard: boolean;
  canViewTeamLeadDashboard: boolean;
  canViewMemberDashboard: boolean;
}

export interface PermissionsConfig {
  [role: string]: RolePermissions;
}

export type UserStatus = "active" | "pending" | "suspended" | "deactivated";
export type PresenceStatus = "online" | "offline" | "away" | "out_of_office";

export interface User {
  id: string;
  name: string;
  role: Role;
  presenceStatus?: PresenceStatus;
  lastSeen?: string;
  statusMessage?: string;
  avatarUrl?: string;
  email?: string;
  designation?: string;
  phoneNumber?: string;
  teamId?: string;
  reportsTo?: string; // ID of the user this user reports to (Manager or TeamLead)
  password?: string; // Hashed password in real app
  pin?: string; // Hashed PIN in real app
  status: UserStatus;
  emailNotificationsEnabled?: boolean; // Whether user wants to receive email notifications
  createdAt: string;
}

export interface Project {
  id: string;
  name: string;
  key: string;
  description?: string;
  color?: string;
}

export interface Ticket {
  id: string;
  projectId: string;
  key: string;
  title: string;
  description: string;
  status: TicketStatus;
  priority: TicketPriority;
  assigneeId?: string;
  reporterId?: string;
  type: TicketType;
  tags?: string[];
  createdAt: string;
  updatedAt: string;
  dueDate?: string;
  estimate?: number;
}

export interface Comment {
  id: string;
  ticketId: string;
  userId: string;
  text: string;
  createdAt: string;
}

export interface Team {
  id: string;
  name: string;
  leadId: string;
  memberIds: string[];
}

export type AttendanceStatus = "Present" | "Absent" | "Late" | "Half-day" | "On Leave";

export interface Attendance {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD format
  checkInTime?: string;
  checkOutTime?: string;
  status: AttendanceStatus;
  workingHours?: number;
  breakDuration?: number; // in minutes
  location?: string;
  checkInLocation?: string;
  checkOutLocation?: string;
  checkInDistance?: number;
  checkOutDistance?: number;
  checkInOfficeName?: string;
  checkOutOfficeName?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  senderId: string;
  recipientId?: string;
  groupId?: string;
  content?: string;
  isRead: boolean;
  messageType?: 'text' | 'emoji' | 'gif' | 'file';
  createdAt: string;
  updatedAt?: string;
  senderName?: string;
  senderAvatar?: string;
  attachmentId?: string;
  fileName?: string;
  filePath?: string;
  fileSize?: number;
  mimeType?: string;
}

export interface Conversation {
  userId: string;
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  role: Role;
  lastMessage?: string;
  lastMessageTime?: string;
  unreadCount: number;
}

export type AuditActionType = 
  | "user_created" 
  | "user_updated" 
  | "user_deleted" 
  | "user_deactivated" 
  | "user_reactivated" 
  | "user_suspended" 
  | "user_approved";

export type AuditEntityType = "user" | "project" | "ticket" | "team" | "system";

export interface AuditLog {
  id: string;
  actionType: AuditActionType;
  entityType: AuditEntityType;
  entityId: string;
  performedBy: string;
  performedByName: string;
  targetUserId?: string;
  targetUserName?: string;
  targetUserEmail?: string;
  changes?: Record<string, any>;
  reason?: string;
  ipAddress?: string;
  userAgent?: string;
  createdAt: string;
}
