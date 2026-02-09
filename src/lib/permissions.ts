import { Role } from "@/types";

export interface Permissions {
  // User Management
  canCreateUser: boolean;
  canEditUser: boolean;
  canDeleteUser: boolean;
  canAssignRole: (role: Role) => boolean;
  
  // Project Management
  canCreateProject: boolean;
  canEditProject: boolean;
  canDeleteProject: boolean;
  canViewAllProjects: boolean;
  
  // Ticket Management
  canCreateTicket: boolean;
  canEditTicket: (ticketAssigneeId?: string, currentUserId?: string) => boolean;
  canDeleteTicket: boolean;
  canAssignTicket: boolean;
  canViewAllTickets: boolean;
  
  // Team Management
  canManageTeams: boolean;
  canViewAllTeams: boolean;
  
  // Settings
  canEditSystemSettings: boolean;
  canEditWorkflowSettings: boolean;
  
  // Dashboard Access
  canViewAdminDashboard: boolean;
  canViewManagerDashboard: boolean;
  canViewTeamLeadDashboard: boolean;
  canViewMemberDashboard: boolean;
}

export function getPermissions(role: Role, currentUserId?: string): Permissions {
  switch (role) {
    case "Admin":
      return {
        // User Management
        canCreateUser: true,
        canEditUser: true,
        canDeleteUser: true,
        canAssignRole: () => true, // Can assign any role
        
        // Project Management
        canCreateProject: true,
        canEditProject: true,
        canDeleteProject: true,
        canViewAllProjects: true,
        
        // Ticket Management
        canCreateTicket: true,
        canEditTicket: () => true, // Can edit any ticket
        canDeleteTicket: true,
        canAssignTicket: true,
        canViewAllTickets: true,
        
        // Team Management
        canManageTeams: true,
        canViewAllTeams: true,
        
        // Settings
        canEditSystemSettings: true,
        canEditWorkflowSettings: true,
        
        // Dashboard Access
        canViewAdminDashboard: true,
        canViewManagerDashboard: true,
        canViewTeamLeadDashboard: true,
        canViewMemberDashboard: true,
      };
      
    case "Auditor":
      return {
        // User Management - No access
        canCreateUser: false,
        canEditUser: false,
        canDeleteUser: false,
        canAssignRole: () => false,
        
        // Project Management - No access
        canCreateProject: false,
        canEditProject: false,
        canDeleteProject: false,
        canViewAllProjects: false,
        
        // Ticket Management - No access
        canCreateTicket: false,
        canEditTicket: () => false,
        canDeleteTicket: false,
        canAssignTicket: false,
        canViewAllTickets: false,
        
        // Team Management - No access
        canManageTeams: false,
        canViewAllTeams: false,
        
        // Settings - No access
        canEditSystemSettings: false,
        canEditWorkflowSettings: false,
        
        // Dashboard Access - No access to any dashboard
        canViewAdminDashboard: false,
        canViewManagerDashboard: false,
        canViewTeamLeadDashboard: false,
        canViewMemberDashboard: false,
      };
      
    case "Manager":
      return {
        // User Management
        canCreateUser: true,
        canEditUser: true,
        canDeleteUser: false,
        canAssignRole: (targetRole: Role) => {
          // Managers can only assign Member and TeamLead roles
          return targetRole === "Member" || targetRole === "TeamLead";
        },
        
        // Project Management
        canCreateProject: false, // Only Admin can create projects
        canEditProject: false,
        canDeleteProject: false,
        canViewAllProjects: true, // Can view all projects
        
        // Ticket Management
        canCreateTicket: true,
        canEditTicket: () => true, // Can edit tickets in their projects
        canDeleteTicket: false,
        canAssignTicket: true,
        canViewAllTickets: true,
        
        // Team Management
        canManageTeams: false,
        canViewAllTeams: true,
        
        // Settings
        canEditSystemSettings: false,
        canEditWorkflowSettings: false,
        
        // Dashboard Access
        canViewAdminDashboard: false,
        canViewManagerDashboard: true,
        canViewTeamLeadDashboard: false,
        canViewMemberDashboard: false,
      };
      
    case "TeamLead":
      return {
        // User Management
        canCreateUser: false,
        canEditUser: false,
        canDeleteUser: false,
        canAssignRole: () => false,
        
        // Project Management
        canCreateProject: false,
        canEditProject: false,
        canDeleteProject: false,
        canViewAllProjects: false, // Only see projects their team works on
        
        // Ticket Management
        canCreateTicket: true,
        canEditTicket: () => true, // Can edit team tickets
        canDeleteTicket: false,
        canAssignTicket: true, // Can assign to team members
        canViewAllTickets: false, // Only team tickets
        
        // Team Management
        canManageTeams: false,
        canViewAllTeams: false,
        
        // Settings
        canEditSystemSettings: false,
        canEditWorkflowSettings: false,
        
        // Dashboard Access
        canViewAdminDashboard: false,
        canViewManagerDashboard: false,
        canViewTeamLeadDashboard: true,
        canViewMemberDashboard: false,
      };
      
    case "Member":
    default:
      return {
        // User Management
        canCreateUser: false,
        canEditUser: false,
        canDeleteUser: false,
        canAssignRole: () => false,
        
        // Project Management
        canCreateProject: false,
        canEditProject: false,
        canDeleteProject: false,
        canViewAllProjects: false,
        
        // Ticket Management
        canCreateTicket: false, // Members cannot create tickets
        canEditTicket: (ticketAssigneeId?: string, currentUserId?: string) => {
          // Can only edit tickets assigned to them
          return ticketAssigneeId === currentUserId;
        },
        canDeleteTicket: false,
        canAssignTicket: false, // Cannot assign tickets to others
        canViewAllTickets: false, // Only see assigned tickets
        
        // Team Management
        canManageTeams: false,
        canViewAllTeams: false,
        
        // Settings
        canEditSystemSettings: false,
        canEditWorkflowSettings: false,
        
        // Dashboard Access
        canViewAdminDashboard: false,
        canViewManagerDashboard: false,
        canViewTeamLeadDashboard: false,
        canViewMemberDashboard: true,
      };
  }
}

