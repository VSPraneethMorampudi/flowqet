import React, { createContext, useContext, useReducer, ReactNode, useEffect, useState } from "react";
import { User, Project, Ticket, Team, Comment, Role, TicketStatus, WorkflowSettings, PermissionsConfig } from "@/types";
import { apiService } from "@/lib/api";
import { getPermissions, Permissions } from "@/lib/permissions";

interface AppState {
  users: User[];
  projects: Project[];
  tickets: Ticket[];
  teams: Team[];
  comments: Comment[];
  currentRole: Role;
  currentUserId: string | null;
  sidebarCollapsed: boolean;
  workflowSettings: WorkflowSettings;
  permissionsConfig: PermissionsConfig;
  isAuthenticated: boolean;
}

type AppAction =
  | { type: "SET_ROLE"; payload: Role }
  | { type: "SET_CURRENT_USER"; payload: string }
  | { type: "TOGGLE_SIDEBAR" }
  | { type: "LOAD_USERS"; payload: User[] }
  | { type: "LOAD_PROJECTS"; payload: Project[] }
  | { type: "LOAD_TICKETS"; payload: Ticket[] }
  | { type: "LOAD_TEAMS"; payload: Team[] }
  | { type: "LOAD_COMMENTS"; payload: Comment[] }
  | { type: "ADD_TICKET"; payload: Ticket }
  | { type: "UPDATE_TICKET"; payload: Ticket }
  | { type: "DELETE_TICKET"; payload: string }
  | { type: "UPDATE_TICKET_STATUS"; payload: { ticketId: string; status: TicketStatus } }
  | { type: "ADD_COMMENT"; payload: Comment }
  | { type: "ADD_USER"; payload: User }
  | { type: "UPDATE_USER"; payload: User }
  | { type: "DELETE_USER"; payload: string }
  | { type: "ADD_PROJECT"; payload: Project }
  | { type: "UPDATE_PROJECT"; payload: Project }
  | { type: "DELETE_PROJECT"; payload: string }
  | { type: "UPDATE_WORKFLOW_SETTINGS"; payload: WorkflowSettings }
  | { type: "UPDATE_PERMISSIONS_CONFIG"; payload: PermissionsConfig }
  | { type: "LOGIN"; payload: { userId: string; role: Role } }
  | { type: "LOGOUT" }
  | { type: "APPROVE_USER"; payload: string }
  | { type: "SUSPEND_USER"; payload: string }
  | { type: "RESET_PASSWORD"; payload: { email: string; newPassword: string } };

const initialWorkflowSettings: WorkflowSettings = {
  statuses: ["Backlog", "In Progress", "In Review", "Blocked", "Done"],
  priorities: ["Low", "Medium", "High", "Critical"],
  types: ["Task", "Bug", "Story"],
};

const initialPermissionsConfig: PermissionsConfig = {
  Admin: {
    canCreateUser: true,
    canEditUser: true,
    canDeleteUser: true,
    canCreateProject: true,
    canEditProject: true,
    canDeleteProject: true,
    canViewAllProjects: true,
    canCreateTicket: true,
    canEditTicket: true,
    canDeleteTicket: true,
    canAssignTicket: true,
    canViewAllTickets: true,
    canManageTeams: true,
    canViewAllTeams: true,
    canEditSystemSettings: true,
    canEditWorkflowSettings: true,
    canViewAdminDashboard: true,
    canViewManagerDashboard: true,
    canViewTeamLeadDashboard: true,
    canViewMemberDashboard: true,
  },
  Auditor: {
    canCreateUser: false,
    canEditUser: false,
    canDeleteUser: false,
    canCreateProject: false,
    canEditProject: false,
    canDeleteProject: false,
    canViewAllProjects: false,
    canCreateTicket: false,
    canEditTicket: false,
    canDeleteTicket: false,
    canAssignTicket: false,
    canViewAllTickets: false,
    canManageTeams: false,
    canViewAllTeams: false,
    canEditSystemSettings: false,
    canEditWorkflowSettings: false,
    canViewAdminDashboard: false,
    canViewManagerDashboard: false,
    canViewTeamLeadDashboard: false,
    canViewMemberDashboard: false,
  },
  Manager: {
    canCreateUser: true,
    canEditUser: true,
    canDeleteUser: false,
    canCreateProject: true,
    canEditProject: true,
    canDeleteProject: false,
    canViewAllProjects: true,
    canCreateTicket: true,
    canEditTicket: true,
    canDeleteTicket: false,
    canAssignTicket: true,
    canViewAllTickets: true,
    canManageTeams: true,
    canViewAllTeams: true,
    canEditSystemSettings: false,
    canEditWorkflowSettings: false,
    canViewAdminDashboard: false,
    canViewManagerDashboard: true,
    canViewTeamLeadDashboard: true,
    canViewMemberDashboard: true,
  },
  TeamLead: {
    canCreateUser: false,
    canEditUser: false,
    canDeleteUser: false,
    canCreateProject: false,
    canEditProject: false,
    canDeleteProject: false,
    canViewAllProjects: false,
    canCreateTicket: true,
    canEditTicket: true,
    canDeleteTicket: false,
    canAssignTicket: true,
    canViewAllTickets: false,
    canManageTeams: false,
    canViewAllTeams: false,
    canEditSystemSettings: false,
    canEditWorkflowSettings: false,
    canViewAdminDashboard: false,
    canViewManagerDashboard: false,
    canViewTeamLeadDashboard: true,
    canViewMemberDashboard: true,
  },
  Member: {
    canCreateUser: false,
    canEditUser: false,
    canDeleteUser: false,
    canCreateProject: false,
    canEditProject: false,
    canDeleteProject: false,
    canViewAllProjects: false,
    canCreateTicket: false,
    canEditTicket: true,
    canDeleteTicket: false,
    canAssignTicket: false,
    canViewAllTickets: false,
    canManageTeams: false,
    canViewAllTeams: false,
    canEditSystemSettings: false,
    canEditWorkflowSettings: false,
    canViewAdminDashboard: false,
    canViewManagerDashboard: false,
    canViewTeamLeadDashboard: false,
    canViewMemberDashboard: true,
  },
};

// Load initial state from localStorage if available
const loadAuthState = () => {
  try {
    const token = localStorage.getItem("authToken");
    const saved = localStorage.getItem("authState");
    
    // If no token exists, clear authState (user logged out or token expired)
    if (!token && saved) {
      localStorage.removeItem("authState");
      return {
        currentUserId: null,
        currentRole: "Member" as Role,
        isAuthenticated: false,
        sidebarCollapsed: false,
      };
    }
    
    // Only restore auth state if token exists
    if (token && saved) {
      const parsed = JSON.parse(saved);
      return {
        currentUserId: parsed.currentUserId || null,
        currentRole: parsed.currentRole || "Member",
        isAuthenticated: parsed.isAuthenticated || false,
        sidebarCollapsed: parsed.sidebarCollapsed || false,
      };
    }
  } catch (e) {
    console.error("Error loading auth state:", e);
    // Clear corrupted auth state
    localStorage.removeItem("authState");
    localStorage.removeItem("authToken");
  }
  return {
    currentUserId: null,
    currentRole: "Member" as Role,
    isAuthenticated: false,
    sidebarCollapsed: false,
  };
};

const savedAuthState = loadAuthState();

const initialState: AppState = {
  users: [],
  projects: [],
  tickets: [],
  teams: [],
  comments: [],
  currentRole: savedAuthState.currentRole,
  currentUserId: savedAuthState.currentUserId,
  sidebarCollapsed: savedAuthState.sidebarCollapsed,
  workflowSettings: initialWorkflowSettings,
  permissionsConfig: initialPermissionsConfig,
  isAuthenticated: savedAuthState.isAuthenticated,
};

function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case "LOAD_USERS":
      return { ...state, users: action.payload };
    case "LOAD_PROJECTS":
      return { ...state, projects: action.payload };
    case "LOAD_TICKETS":
      return { ...state, tickets: action.payload };
    case "LOAD_TEAMS":
      return { ...state, teams: action.payload };
    case "LOAD_COMMENTS":
      return { ...state, comments: action.payload };
    case "SET_ROLE":
      // Only allow role switching for Admin users
      const currentUser = state.users.find(u => u.id === state.currentUserId);
      if (currentUser?.role !== 'Admin') {
        // Non-admin users cannot switch roles - return unchanged state
        return state;
      }
      // Also update currentUserId to match a user with that role
      const userWithRole = state.users.find(u => u.role === action.payload);
      return { 
        ...state, 
        currentRole: action.payload,
        currentUserId: userWithRole?.id || state.currentUserId
      };
    case "SET_CURRENT_USER":
      return { ...state, currentUserId: action.payload };
    case "TOGGLE_SIDEBAR":
      return { ...state, sidebarCollapsed: !state.sidebarCollapsed };
    case "ADD_TICKET":
      return { ...state, tickets: [...state.tickets, action.payload] };
    case "UPDATE_TICKET":
      return {
        ...state,
        tickets: state.tickets.map(t => t.id === action.payload.id ? action.payload : t),
      };
    case "DELETE_TICKET":
      return {
        ...state,
        tickets: state.tickets.filter(t => t.id !== action.payload),
      };
    case "UPDATE_TICKET_STATUS":
      return {
        ...state,
        tickets: state.tickets.map(t =>
          t.id === action.payload.ticketId
            ? { ...t, status: action.payload.status, updatedAt: new Date().toISOString() }
            : t
        ),
      };
    case "ADD_COMMENT":
      return { ...state, comments: [...state.comments, action.payload] };
    case "ADD_USER":
      return { ...state, users: [...state.users, action.payload] };
    case "UPDATE_USER":
      return {
        ...state,
        users: state.users.map(u => u.id === action.payload.id ? action.payload : u),
      };
    case "DELETE_USER":
      return {
        ...state,
        users: state.users.filter(u => u.id !== action.payload),
        tickets: state.tickets.map(t => 
          t.assigneeId === action.payload ? { ...t, assigneeId: undefined } : t
        ),
      };
    case "ADD_PROJECT":
      return { ...state, projects: [...state.projects, action.payload] };
    case "UPDATE_PROJECT":
      return {
        ...state,
        projects: state.projects.map(p => p.id === action.payload.id ? action.payload : p),
      };
    case "DELETE_PROJECT":
      return {
        ...state,
        projects: state.projects.filter(p => p.id !== action.payload),
        tickets: state.tickets.filter(t => t.projectId !== action.payload),
      };
    case "UPDATE_WORKFLOW_SETTINGS":
      return {
        ...state,
        workflowSettings: action.payload,
      };
    case "UPDATE_PERMISSIONS_CONFIG":
      return {
        ...state,
        permissionsConfig: action.payload,
      };
    case "LOGIN":
      // On login, always set role to user's actual role (not demo role)
      const loggedInUser = state.users.find(u => u.id === action.payload.userId);
      const actualRole = loggedInUser?.role || action.payload.role;
      return {
        ...state,
        isAuthenticated: true,
        currentUserId: action.payload.userId,
        currentRole: actualRole, // Use actual user role, not demo role
      };
    case "LOGOUT":
      return {
        ...state,
        isAuthenticated: false,
        currentUserId: null,
        currentRole: "Member",
      };
    case "APPROVE_USER":
      return {
        ...state,
        users: state.users.map(u =>
          u.id === action.payload ? { ...u, status: "active" as const } : u
        ),
      };
    case "SUSPEND_USER":
      return {
        ...state,
        users: state.users.map(u =>
          u.id === action.payload ? { ...u, status: "suspended" as const } : u
        ),
      };
    case "RESET_PASSWORD":
      return {
        ...state,
        users: state.users.map(u =>
          u.email === action.payload.email
            ? { ...u, password: action.payload.newPassword }
            : u
        ),
      };
    default:
      return state;
  }
}

interface AppContextType extends AppState {
  dispatch: React.Dispatch<AppAction>;
  isInitialized: boolean;
  getCurrentUser: () => User | undefined;
  getUserById: (id: string) => User | undefined;
  getProjectById: (id: string) => Project | undefined;
  getTicketsByAssignee: (userId: string) => Ticket[];
  getTicketsByProject: (projectId: string) => Ticket[];
  getTeamByUserId: (userId: string) => Team | undefined;
  getCommentsByTicketId: (ticketId: string) => Comment[];
  permissions: Permissions;
  getWorkflowSettings: () => WorkflowSettings;
  getPermissionsConfig: () => PermissionsConfig;
  getUserByEmail: (email: string) => User | undefined;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  loginWithPin: (email: string, pin: string) => Promise<{ success: boolean; error?: string }>;
  signup: (name: string, email: string, password: string, designation?: string, phoneNumber?: string, pin?: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  approveUser: (userId: string) => Promise<void>;
  resetPassword: (email: string, newPassword: string) => Promise<{ success: boolean; error?: string }>;
  setPin: (pin: string) => Promise<{ success: boolean; error?: string }>;
  verifyPin: (pin: string) => Promise<boolean>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(appReducer, initialState);
  const [isInitialized, setIsInitialized] = useState(false);

  // Initialize authentication state on mount (runs once)
  useEffect(() => {
    if (isInitialized) return;
    
    const initializeAuth = async () => {
      const token = localStorage.getItem('authToken');
      const savedAuthState = localStorage.getItem("authState");
      
      // If we have a token and saved state, verify token before restoring
      if (token && savedAuthState) {
        try {
          const parsed = JSON.parse(savedAuthState);
          if (parsed.isAuthenticated && parsed.currentUserId) {
            // Verify token is still valid before restoring auth state
            const verifyResult = await apiService.verifyToken();
            if (verifyResult.success && verifyResult.user) {
              // Token is valid, restore authentication state
              const user = transformUser(verifyResult.user);
              // Add user to state if not already present
              const existingUser = state.users.find(u => u.id === user.id);
              if (!existingUser) {
                const { password: _, ...userWithoutPassword } = user;
                dispatch({ type: "ADD_USER", payload: userWithoutPassword as User });
              } else {
                dispatch({ type: "UPDATE_USER", payload: user });
              }
              // Restore authentication state
              dispatch({ type: "LOGIN", payload: { userId: user.id, role: user.role } });
              // Mark as initialized after state update
              setIsInitialized(true);
              return;
            } else {
              // Token is invalid, clear auth state immediately
              console.log("Token verification failed, clearing auth state");
              localStorage.removeItem("authState");
              localStorage.removeItem("authToken");
              dispatch({ type: "LOGOUT" });
              // Redirect to login if not already there
              if (window.location.pathname !== '/login' && window.location.pathname !== '/signup') {
                window.location.href = '/login';
                return; // Don't mark as initialized yet, let redirect happen
              }
            }
          }
        } catch (e) {
          console.error("Error restoring auth state:", e);
          localStorage.removeItem("authState");
          localStorage.removeItem("authToken");
          dispatch({ type: "LOGOUT" });
          // Redirect to login if not already there
          if (window.location.pathname !== '/login' && window.location.pathname !== '/signup') {
            window.location.href = '/login';
            return; // Don't mark as initialized yet, let redirect happen
          }
        }
      } else if (!token && savedAuthState) {
        // Clear invalid auth state
        localStorage.removeItem("authState");
        dispatch({ type: "LOGOUT" });
      }
      
      // Mark as initialized even if no auth state
      setIsInitialized(true);
    };
    
    // Run immediately
    initializeAuth();
  }, [isInitialized]);

  // Load data when authenticated and initialized
  useEffect(() => {
    // Wait for initialization to complete AND user to be authenticated
    if (!isInitialized || !state.isAuthenticated) {
      return;
    }
    
    const token = localStorage.getItem('authToken');
    
    // If no token, don't proceed - logout
    if (!token) {
      dispatch({ type: "LOGOUT" });
      return;
    }

    const loadData = async () => {
      // Verify token still exists
      const tokenCheck = localStorage.getItem('authToken');
      if (!tokenCheck) {
        dispatch({ type: "LOGOUT" });
        return;
      }

      // Track if we got a 401 error (token invalid/expired)
      let has401Error = false;

      try {
        // First, verify token and get current user to ensure it's still valid
        const verifyResult = await apiService.verifyToken().catch(err => {
          if (err?.message?.includes('Unauthorized') || err?.message?.includes('401')) {
            has401Error = true;
          }
          return { success: false };
        });

        if (!verifyResult.success || has401Error) {
          // Token is invalid, logout
          dispatch({ type: "LOGOUT" });
          localStorage.removeItem("authState");
          localStorage.removeItem("authToken");
          if (window.location.pathname !== '/login' && window.location.pathname !== '/signup') {
            window.location.href = '/login';
          }
          return;
        }

        // Token is valid, update user in state if needed
        if (verifyResult.success && 'user' in verifyResult && verifyResult.user) {
          const user = transformUser(verifyResult.user);
          const existingUser = state.users.find(u => u.id === user.id);
          if (!existingUser) {
            const { password: _, ...userWithoutPassword } = user;
            dispatch({ type: "ADD_USER", payload: userWithoutPassword as User });
          } else {
            dispatch({ type: "UPDATE_USER", payload: user });
          }
          // Ensure current user ID matches the verified user
          if (state.currentUserId !== user.id) {
            dispatch({ type: "LOGIN", payload: { userId: user.id, role: user.role } });
          }
        }

        // Now load all data
        const [users, projects, tickets, teams, comments] = await Promise.all([
          apiService.getUsers().catch(err => {
            // Check for 401 errors
            if (err?.message?.includes('Unauthorized') || err?.message?.includes('401')) {
              has401Error = true;
              // Don't log 401 errors - they're handled by apiService
            } else {
              console.error("Error loading users:", err);
            }
            return [];
          }),
          apiService.getProjects().catch(err => {
            if (err?.message?.includes('Unauthorized') || err?.message?.includes('401')) {
              has401Error = true;
            } else {
              console.error("Error loading projects:", err);
            }
            return [];
          }),
          apiService.getTickets().catch(err => {
            if (err?.message?.includes('Unauthorized') || err?.message?.includes('401')) {
              has401Error = true;
            } else {
              console.error("Error loading tickets:", err);
            }
            return [];
          }),
          apiService.getTeams().catch(err => {
            if (err?.message?.includes('Unauthorized') || err?.message?.includes('401')) {
              has401Error = true;
            } else {
              console.error("Error loading teams:", err);
            }
            return [];
          }),
          apiService.getComments().catch(err => {
            if (err?.message?.includes('Unauthorized') || err?.message?.includes('401')) {
              has401Error = true;
            } else {
              console.error("Error loading comments:", err);
            }
            return [];
          }),
        ]);

        // If we got 401 errors, the apiService should have already handled cleanup and redirect
        // Just update state to reflect logout
        if (has401Error) {
          dispatch({ type: "LOGOUT" });
          localStorage.removeItem("authState");
          localStorage.removeItem("authToken");
          if (window.location.pathname !== '/login' && window.location.pathname !== '/signup') {
            window.location.href = '/login';
          }
          return;
        }

        // Transform API data to match our types
        const transformedUsers = users.map(transformUser);
        // Ensure current user is in the users list
        if (state.currentUserId && !transformedUsers.find(u => u.id === state.currentUserId)) {
          // Current user not in list, try to get from verifyToken
          try {
            const verifyResult = await apiService.verifyToken();
            if (verifyResult.success && verifyResult.user) {
              const user = transformUser(verifyResult.user);
              const { password: _, ...userWithoutPassword } = user;
              transformedUsers.push(userWithoutPassword as User);
            }
          } catch (e) {
            console.error("Error getting current user:", e);
          }
        }
        dispatch({ type: "LOAD_USERS", payload: transformedUsers });
        dispatch({ type: "LOAD_PROJECTS", payload: projects });
        dispatch({ type: "LOAD_TICKETS", payload: tickets.map(transformTicket) });
        dispatch({ type: "LOAD_TEAMS", payload: teams.map(transformTeam) });
        dispatch({ type: "LOAD_COMMENTS", payload: comments });
      } catch (error) {
        // Only log non-401 errors
        if (!(error instanceof Error && (error.message.includes('Unauthorized') || error.message.includes('401')))) {
          console.error("Error loading data from API:", error);
        }
        // If API call fails with 401, apiService already handled cleanup and redirect
        // Just update state
        if (error instanceof Error && (error.message.includes('Unauthorized') || error.message.includes('401'))) {
          dispatch({ type: "LOGOUT" });
          localStorage.removeItem("authState");
          localStorage.removeItem("authToken");
          if (window.location.pathname !== '/login' && window.location.pathname !== '/signup') {
            window.location.href = '/login';
          }
        }
      }
    };

    // Small delay to ensure everything is ready
    const timeoutId = setTimeout(() => {
      loadData();
    }, 100);

    return () => clearTimeout(timeoutId);
  }, [isInitialized, state.isAuthenticated]);
  
  // SECURITY: Prevent data loading if not authenticated
  // This ensures no API calls are made before authentication
  useEffect(() => {
    if (!state.isAuthenticated && !localStorage.getItem('authToken')) {
      // Clear any loaded data if user is not authenticated
      dispatch({ type: "LOAD_USERS", payload: [] });
      dispatch({ type: "LOAD_PROJECTS", payload: [] });
      dispatch({ type: "LOAD_TICKETS", payload: [] });
      dispatch({ type: "LOAD_TEAMS", payload: [] });
      dispatch({ type: "LOAD_COMMENTS", payload: [] });
    }
  }, [state.isAuthenticated]);

  // Sync tickets with API when they change
  useEffect(() => {
    // This effect will handle syncing, but we'll do it in the reducer actions instead
    // to avoid infinite loops
  }, [state.tickets]);

  // Helper functions to transform API data
  const transformUser = (user: any): User => ({
    ...user,
    role: user.role as Role,
    status: user.status || "active",
  });

  const transformTicket = (ticket: any): Ticket => ({
    ...ticket,
    status: ticket.status as TicketStatus,
    tags: Array.isArray(ticket.tags) ? ticket.tags : [],
  });

  const transformTeam = (team: any): Team => ({
    ...team,
    memberIds: Array.isArray(team.memberIds) ? team.memberIds : [],
  });

  // Persist authentication state to localStorage
  useEffect(() => {
    const authState = {
      currentUserId: state.currentUserId,
      currentRole: state.currentRole,
      isAuthenticated: state.isAuthenticated,
      sidebarCollapsed: state.sidebarCollapsed,
    };
    if (state.isAuthenticated) {
      localStorage.setItem("authState", JSON.stringify(authState));
    } else {
      localStorage.removeItem("authState");
    }
  }, [state.currentUserId, state.currentRole, state.isAuthenticated, state.sidebarCollapsed]);

  const getCurrentUser = () => {
    if (!state.currentUserId) return undefined;
    
    // First try to find user in users list
    let user = state.users.find(u => u.id === state.currentUserId);
    
    // If user not found but we have currentUserId, try to get from verifyToken
    // This handles the case where user just logged in but users list hasn't loaded yet
    if (!user && state.isAuthenticated && state.currentUserId) {
      // Return a minimal user object based on saved auth state
      const savedAuthState = localStorage.getItem("authState");
      if (savedAuthState) {
        try {
          const parsed = JSON.parse(savedAuthState);
          // Return a temporary user object until full user data loads
          return {
            id: state.currentUserId,
            name: '', // Will be filled when users list loads
            email: '',
            role: state.currentRole,
            status: 'active' as const,
            avatarUrl: `https://api.dicebear.com/7.x/avataaars/svg?seed=${state.currentUserId}`,
            createdAt: new Date().toISOString(),
          } as User;
        } catch (e) {
          // Ignore parse errors
        }
      }
    }
    
    return user;
  };
  const getUserByEmail = (email: string) => state.users.find(u => u.email === email);
  const getUserById = (id: string) => state.users.find(u => u.id === id);
  const getProjectById = (id: string) => state.projects.find(p => p.id === id);
  const getTicketsByAssignee = (userId: string) => state.tickets.filter(t => t.assigneeId === userId);
  const getTicketsByProject = (projectId: string) => state.tickets.filter(t => t.projectId === projectId);
  const getTeamByUserId = (userId: string) => state.teams.find(t => t.memberIds.includes(userId) || t.leadId === userId);
  const getCommentsByTicketId = (ticketId: string) => state.comments.filter(c => c.ticketId === ticketId);
  const getWorkflowSettings = () => state.workflowSettings;
  const getPermissionsConfig = () => state.permissionsConfig;
  
  // Convert RolePermissions to Permissions format
  const rolePerms = state.permissionsConfig[state.currentRole] || state.permissionsConfig.Member;
  const permissions: Permissions = {
    ...rolePerms,
    canAssignRole: (role: Role) => {
      // Admins can assign any role, Managers can assign Member/TeamLead
      if (state.currentRole === "Admin") return true;
      if (state.currentRole === "Manager") {
        return role === "Member" || role === "TeamLead";
      }
      return false;
    },
    canEditTicket: (ticketAssigneeId?: string, currentUserId?: string) => {
      // If canEditTicket is true in config, allow editing
      if (rolePerms.canEditTicket) return true;
      // Otherwise, only if assigned to current user
      return ticketAssigneeId === currentUserId;
    },
  };

  const loginWithPin = async (email: string, pin: string) => {
    try {
      const result = await apiService.loginWithPin(email, pin);
      if (result.success && result.user && result.token) {
        const user = transformUser(result.user);
        
        // Check user status
        if (user.status === "pending") {
          apiService.logout();
          return { success: false, error: "Your account is pending approval. Please wait for admin approval." };
        }
        if (user.status === "suspended") {
          apiService.logout();
          return { success: false, error: "Your account has been suspended. Please contact admin." };
        }
        
        if (user.status !== "active") {
          apiService.logout();
          return { success: false, error: "Your account is not active. Please contact admin." };
        }
        
        // Add user to state
        const existingUser = state.users.find(u => u.id === user.id);
        if (!existingUser) {
          const { password: _, ...userWithoutPassword } = user;
          dispatch({ type: "ADD_USER", payload: userWithoutPassword as User });
        } else {
          dispatch({ type: "UPDATE_USER", payload: user });
        }
        
        // Dispatch login action
        dispatch({ type: "LOGIN", payload: { userId: user.id, role: user.role } });
        
        // Load data after login
        setTimeout(async () => {
          try {
            const token = localStorage.getItem('authToken');
            if (token) {
              const [users, projects, tickets, teams, comments] = await Promise.all([
                apiService.getUsers().catch(() => []),
                apiService.getProjects().catch(() => []),
                apiService.getTickets().catch(() => []),
                apiService.getTeams().catch(() => []),
                apiService.getComments().catch(() => [])
              ]);
              
              dispatch({ type: "LOAD_USERS", payload: users });
              dispatch({ type: "LOAD_PROJECTS", payload: projects });
              dispatch({ type: "LOAD_TICKETS", payload: tickets });
              dispatch({ type: "LOAD_TEAMS", payload: teams });
              dispatch({ type: "LOAD_COMMENTS", payload: comments });
            }
          } catch (error) {
            console.error("Error loading initial data:", error);
          }
        }, 100);
        
        return { success: true };
      }
      return result;
    } catch (error: any) {
      return { success: false, error: error?.message || "PIN login failed. Please try again." };
    }
  };

  const login = async (email: string, password: string) => {
    try {
      const result = await apiService.login(email, password);
      if (result.success && result.user && result.token) {
        const user = transformUser(result.user);
        
        // Check user status - the API already checks this, but double-check for safety
        if (user.status === "pending") {
          // Clear token if login failed due to pending status
          apiService.logout();
          return { success: false, error: "Your account is pending approval. Please wait for admin approval." };
        }
        if (user.status === "suspended") {
          // Clear token if login failed due to suspended status
          apiService.logout();
          return { success: false, error: "Your account has been suspended. Please contact admin." };
        }
        
        // Only proceed if user is active
        if (user.status !== "active") {
          apiService.logout();
          return { success: false, error: "Your account is not active. Please contact admin." };
        }
        
        // Add user to state immediately - this ensures getCurrentUser() works right away
        const existingUser = state.users.find(u => u.id === user.id);
        if (!existingUser) {
          // Remove password before adding to state
          const { password: _, ...userWithoutPassword } = user;
          dispatch({ type: "ADD_USER", payload: userWithoutPassword as User });
        } else {
          // Update user in case it changed (e.g., after approval)
          dispatch({ type: "UPDATE_USER", payload: user });
        }
        
        // Dispatch login action
        dispatch({ type: "LOGIN", payload: { userId: user.id, role: user.role } });
        
        // Load data immediately after successful login
        // Small delay to ensure token is stored and state is updated
        setTimeout(async () => {
          try {
            const token = localStorage.getItem('authToken');
            if (token) {
              const [users, projects, tickets, teams, comments] = await Promise.all([
                apiService.getUsers().catch(err => {
                  console.error("Error loading users:", err);
                  return [];
                }),
                apiService.getProjects().catch(err => {
                  console.error("Error loading projects:", err);
                  return [];
                }),
                apiService.getTickets().catch(err => {
                  console.error("Error loading tickets:", err);
                  return [];
                }),
                apiService.getTeams().catch(err => {
                  console.error("Error loading teams:", err);
                  return [];
                }),
                apiService.getComments().catch(err => {
                  console.error("Error loading comments:", err);
                  return [];
                }),
              ]);

              // Transform API data to match our types
              // Make sure current user is included in the users list
              const transformedUsers = users.map(transformUser);
              const currentUserInList = transformedUsers.find(u => u.id === user.id);
              if (!currentUserInList) {
                // Add current user if not in list (shouldn't happen, but safety check)
                const { password: _, ...userWithoutPassword } = user;
                transformedUsers.push(userWithoutPassword as User);
              }
              
              dispatch({ type: "LOAD_USERS", payload: transformedUsers });
              dispatch({ type: "LOAD_PROJECTS", payload: projects });
              dispatch({ type: "LOAD_TICKETS", payload: tickets.map(transformTicket) });
              dispatch({ type: "LOAD_TEAMS", payload: teams.map(transformTeam) });
              dispatch({ type: "LOAD_COMMENTS", payload: comments });
            }
          } catch (error) {
            console.error("Error loading data after login:", error);
            // Don't fail login if data loading fails, just log it
          }
        }, 100);
        
        return { success: true };
      }
      return { success: false, error: result.error || "Login failed. Please check your credentials." };
    } catch (error: any) {
      // Extract error message properly
      let errorMessage = "Network error. Please try again.";
      if (error?.message) {
        errorMessage = error.message;
      } else if (error?.error) {
        errorMessage = error.error;
      } else if (typeof error === 'string') {
        errorMessage = error;
      }
      return { success: false, error: errorMessage };
    }
  };

  const signup = async (name: string, email: string, password: string, designation?: string, phoneNumber?: string, pin?: string) => {
    try {
      // Never log passwords - create user object without logging
      const newUser: User = {
        id: `u${Date.now()}`,
        name,
        email,
        password, // Only used for API call, never logged
        pin, // PIN will be hashed on server
        role: "Member",
        status: "pending",
        designation,
        phoneNumber,
        avatarUrl: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(name)}`,
        createdAt: new Date().toISOString(),
      };
      await apiService.createUser(newUser);
      // Remove password and pin before adding to state
      const { password: _, pin: __, ...userWithoutPassword } = newUser;
      dispatch({ type: "ADD_USER", payload: userWithoutPassword as User });
      return { success: true };
    } catch (error: any) {
      // Never log password in error messages
      const errorMessage = error.message || "Signup failed";
      return { success: false, error: errorMessage };
    }
  };

  const logout = () => {
    // Clear all authentication data
    apiService.logout();
    // Clear authState from localStorage immediately
    localStorage.removeItem("authState");
    // Clear any user data from state
    dispatch({ type: "LOGOUT" });
    // Clear users, projects, tickets, etc. to ensure clean state
    dispatch({ type: "LOAD_USERS", payload: [] });
    dispatch({ type: "LOAD_PROJECTS", payload: [] });
    dispatch({ type: "LOAD_TICKETS", payload: [] });
    dispatch({ type: "LOAD_TEAMS", payload: [] });
    dispatch({ type: "LOAD_COMMENTS", payload: [] });
  };

  const approveUser = async (userId: string) => {
    try {
      await apiService.approveUser(userId);
      dispatch({ type: "APPROVE_USER", payload: userId });
      // Reload users to get updated status
      const users = await apiService.getUsers();
      dispatch({ type: "LOAD_USERS", payload: users.map(transformUser) });
    } catch (error) {
      console.error("Error approving user:", error);
    }
  };

  const resetPassword = async (email: string, newPassword: string) => {
    try {
      // Call API directly to update password in database
      // Email has already been verified in the check-email step
      const result = await apiService.resetPassword(email, newPassword);
      
      if (result.success) {
        // Update local state if user exists locally
        const user = getUserByEmail(email);
        if (user) {
          dispatch({ type: "RESET_PASSWORD", payload: { email, newPassword } });
        }
        return { success: true };
      } else {
        return { success: false, error: result.error || "Password reset failed" };
      }
    } catch (error: any) {
      console.error("Error resetting password:", error);
      return { success: false, error: error.message || "Password reset failed. Please try again." };
    }
  };

  const setPin = async (pin: string) => {
    try {
      const result = await apiService.setPin(pin);
      if (result.success) {
        // Update user in state to mark PIN as set
        const currentUser = getCurrentUser();
        if (currentUser) {
          dispatch({ type: "UPDATE_USER", payload: { ...currentUser, pin: "***" } });
        }
        return { success: true };
      } else {
        return { success: false, error: result.error || "Failed to set PIN" };
      }
    } catch (error: any) {
      console.error("Error setting PIN:", error);
      return { success: false, error: error.message || "Failed to set PIN. Please try again." };
    }
  };

  const verifyPin = async (pin: string): Promise<boolean> => {
    try {
      const result = await apiService.verifyPin(pin);
      return result.success;
    } catch (error: any) {
      console.error("Error verifying PIN:", error);
      return false;
    }
  };

  // Helper function to sync ticket with API
  const syncTicketToAPI = async (ticket: Ticket, isUpdate: boolean) => {
    try {
      if (isUpdate) {
        await apiService.updateTicket(ticket);
      } else {
        await apiService.createTicket(ticket);
      }
      return true;
    } catch (error) {
      console.error("Error syncing ticket to API:", error);
      return false;
    }
  };

  // Helper function to sync comment with API
  const syncCommentToAPI = async (comment: Comment) => {
    try {
      await apiService.createComment(comment);
      return true;
    } catch (error) {
      console.error("Error syncing comment to API:", error);
      return false;
    }
  };

  // Function to reload tickets from API
  const reloadTickets = async () => {
    try {
      const tickets = await apiService.getTickets();
      dispatch({ type: "LOAD_TICKETS", payload: tickets.map(transformTicket) });
    } catch (error) {
      console.error("Error reloading tickets:", error);
    }
  };

  // Function to reload comments from API
  const reloadComments = async () => {
    try {
      const comments = await apiService.getComments();
      dispatch({ type: "LOAD_COMMENTS", payload: comments });
    } catch (error) {
      console.error("Error reloading comments:", error);
    }
  };

  // Intercept dispatch to sync tickets and comments with API
  const enhancedDispatch = (action: AppAction) => {
    // Handle ticket operations - update state immediately, sync to API in background
    if (action.type === "ADD_TICKET") {
      // Update local state immediately (optimistic update)
      dispatch(action);
      // Sync to API in background, then reload to get server-generated data
      syncTicketToAPI(action.payload, false).then(success => {
        if (success) {
          reloadTickets(); // Reload to get any server-side changes
        }
      }).catch(err => {
        console.error("Failed to sync ticket to API:", err);
      });
      return;
    }
    
    if (action.type === "UPDATE_TICKET") {
      // Update local state immediately
      dispatch(action);
      // Sync to API in background
      syncTicketToAPI(action.payload, true).then(success => {
        if (success) {
          reloadTickets(); // Reload to ensure consistency
        }
      }).catch(err => {
        console.error("Failed to sync ticket update to API:", err);
      });
      return;
    }
    
    if (action.type === "UPDATE_TICKET_STATUS") {
      const ticket = state.tickets.find(t => t.id === action.payload.ticketId);
      if (ticket) {
        const updatedTicket = { ...ticket, status: action.payload.status, updatedAt: new Date().toISOString() };
        // Update local state immediately
        dispatch(action);
        // Sync to API in background
        syncTicketToAPI(updatedTicket, true).then(success => {
          if (success) {
            reloadTickets(); // Reload to ensure consistency
          }
        }).catch(err => {
          console.error("Failed to sync ticket status to API:", err);
        });
      }
      return;
    }
    
    if (action.type === "DELETE_TICKET") {
      // Update local state immediately
      dispatch(action);
      // Delete from API in background
      apiService.deleteTicket(action.payload).then(() => {
        reloadTickets(); // Reload to ensure consistency
      }).catch(error => {
        console.error("Error deleting ticket from API:", error);
      });
      return;
    }
    
    if (action.type === "ADD_COMMENT") {
      // Update local state immediately
      dispatch(action);
      // Sync to API in background
      syncCommentToAPI(action.payload).then(success => {
        if (success) {
          reloadComments(); // Reload to get server-generated data
        }
      }).catch(err => {
        console.error("Failed to sync comment to API:", err);
      });
      return;
    }
    
    // For all other actions, dispatch normally
    dispatch(action);
  };

  return (
    <AppContext.Provider
      value={{
        ...state,
        isInitialized,
        dispatch: enhancedDispatch as React.Dispatch<AppAction>,
        getCurrentUser,
        getUserById,
        getProjectById,
        getTicketsByAssignee,
        getTicketsByProject,
        getTeamByUserId,
        getCommentsByTicketId,
        permissions,
        getWorkflowSettings,
        getPermissionsConfig,
        getUserByEmail,
        login,
        loginWithPin,
        signup,
        logout,
        approveUser,
        resetPassword,
        setPin,
        verifyPin,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useApp must be used within an AppProvider");
  }
  return context;
}
