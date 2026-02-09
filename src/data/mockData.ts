import { User, Project, Ticket, Team, Comment } from "@/types";

const now = new Date().toISOString();

export const mockUsers: User[] = [
  { id: "u1", name: "Sandeep Tikiriha", role: "Admin", email: "sandeep@chips.in", designation: "Project Manager", phoneNumber: "+91-9876543210", avatarUrl: "https://api.dicebear.com/7.x/avataaars/svg?seed=Sandeep", password: "admin123", status: "active", createdAt: now },
  { id: "u2", name: "Harish Sinha", role: "Manager", email: "harish@chips.in", designation: "Reporting Manager", phoneNumber: "+91-9876543211", avatarUrl: "https://api.dicebear.com/7.x/avataaars/svg?seed=Harish", teamId: "t1", password: "manager123", status: "active", createdAt: now },
  { id: "u3", name: "Neha Agrawal", role: "TeamLead", email: "neha@chips.in", designation: "Team Lead", phoneNumber: "+91-9876543212", avatarUrl: "https://api.dicebear.com/7.x/avataaars/svg?seed=Neha", teamId: "t1", password: "lead123", status: "active", createdAt: now },
  { id: "u4", name: "Anudeep Lingala", role: "Member", email: "anudeep@chips.in", designation: "Sr. Software Developer", phoneNumber: "+91-9876543213", avatarUrl: "https://api.dicebear.com/7.x/avataaars/svg?seed=Anudeep", teamId: "t1", password: "member123", status: "active", createdAt: now },
  { id: "u5", name: "Himanshu Upadhyay", role: "Member", email: "himanshu@chips.in", designation: "GIS Developer", phoneNumber: "+91-9876543214", avatarUrl: "https://api.dicebear.com/7.x/avataaars/svg?seed=Himanshu", teamId: "t1", password: "member123", status: "active", createdAt: now },
  { id: "u6", name: "Praneeth Morampudi", role: "Member", email: "praneeth@chips.in", designation: "UI UX Designer", phoneNumber: "+91-9876543215", avatarUrl: "https://api.dicebear.com/7.x/avataaars/svg?seed=Praneeth", teamId: "t1", password: "member123", status: "active", createdAt: now },
];

export const mockTeams: Team[] = [
  { id: "t1", name: "State Geo Portal Team", leadId: "u3", memberIds: ["u3", "u4", "u5", "u6"] },
];

export const mockProjects: Project[] = [
  { id: "p1", name: "State Geo Portal", key: "SGP", description: "State Geo Portal project", color: "#3B82F6" },
  { id: "p2", name: "Mining Department GIS Portal", key: "MDG", description: "Mining Department GIS Portal", color: "#10B981" },
  { id: "p3", name: "CSIDC Portal", key: "CSIDC", description: "CSIDC Portal", color: "#8B5CF6" },
  { id: "p4", name: "Education Department Portal", key: "EDP", description: "Education Department Portal", color: "#F59E0B" },
  { id: "p5", name: "Child and Women Welfare Department Portal", key: "CWW", description: "Child and Women Welfare Department Portal", color: "#EF4444" },
];

const today = new Date();
const daysAgo = (days: number) => new Date(today.getTime() - days * 24 * 60 * 60 * 1000).toISOString();
const daysFromNow = (days: number) => new Date(today.getTime() + days * 24 * 60 * 60 * 1000).toISOString();

export const mockTickets: Ticket[] = [
  // State Geo Portal project
  { id: "1", projectId: "p1", key: "SGP-101", title: "Implement user authentication", description: "Set up JWT-based authentication with refresh tokens", status: "Done", priority: "High", assigneeId: "u4", reporterId: "u3", type: "Story", tags: ["auth", "security"], createdAt: daysAgo(14), updatedAt: daysAgo(2), dueDate: daysAgo(1), estimate: 8 },
  { id: "2", projectId: "p1", key: "SGP-102", title: "Fix login page responsiveness", description: "Login form doesn't render correctly on mobile devices", status: "In Progress", priority: "Medium", assigneeId: "u6", reporterId: "u4", type: "Bug", tags: ["ui", "mobile"], createdAt: daysAgo(10), updatedAt: daysAgo(1), dueDate: daysFromNow(2), estimate: 3 },
  { id: "3", projectId: "p1", key: "SGP-103", title: "Add dashboard analytics", description: "Create charts for ticket statistics and team performance", status: "In Review", priority: "Medium", assigneeId: "u4", reporterId: "u2", type: "Story", tags: ["analytics", "dashboard"], createdAt: daysAgo(7), updatedAt: daysAgo(1), dueDate: daysFromNow(5), estimate: 13 },
  
  // Mining Department GIS Portal
  { id: "4", projectId: "p2", key: "MDG-201", title: "GIS map integration", description: "Integrate GIS maps for mining locations", status: "In Progress", priority: "High", assigneeId: "u5", reporterId: "u3", type: "Story", tags: ["gis", "maps"], createdAt: daysAgo(12), updatedAt: daysAgo(2), dueDate: daysFromNow(4), estimate: 13 },
  { id: "5", projectId: "p2", key: "MDG-202", title: "Mining data visualization", description: "Create visualizations for mining department data", status: "Backlog", priority: "Medium", assigneeId: "u5", reporterId: "u2", type: "Task", tags: ["visualization"], createdAt: daysAgo(5), updatedAt: daysAgo(5), dueDate: daysFromNow(10), estimate: 8 },
  
  // CSIDC Portal
  { id: "6", projectId: "p3", key: "CSIDC-301", title: "Portal setup and configuration", description: "Setup and configure CSIDC portal", status: "In Progress", priority: "High", assigneeId: "u4", reporterId: "u3", type: "Task", tags: ["setup"], createdAt: daysAgo(8), updatedAt: daysAgo(1), dueDate: daysFromNow(3), estimate: 8 },
  
  // Education Department Portal
  { id: "7", projectId: "p4", key: "EDP-401", title: "Education data management", description: "Implement education data management system", status: "In Review", priority: "Medium", assigneeId: "u4", reporterId: "u2", type: "Story", tags: ["data", "management"], createdAt: daysAgo(6), updatedAt: daysAgo(1), dueDate: daysFromNow(7), estimate: 5 },
  
  // Child and Women Welfare Department Portal
  { id: "8", projectId: "p5", key: "CWW-501", title: "Welfare portal UI design", description: "Design UI for child and women welfare portal", status: "In Progress", priority: "High", assigneeId: "u6", reporterId: "u3", type: "Story", tags: ["ui", "design"], createdAt: daysAgo(9), updatedAt: daysAgo(1), dueDate: daysFromNow(3), estimate: 8 },
];

export const mockComments: Comment[] = [
  { id: "c1", ticketId: "1", userId: "u3", text: "This is looking great! Just need to add refresh token logic.", createdAt: daysAgo(5) },
  { id: "c2", ticketId: "1", userId: "u4", text: "Done! Added automatic token refresh when expired.", createdAt: daysAgo(3) },
  { id: "c3", ticketId: "4", userId: "u5", text: "GIS integration is progressing well.", createdAt: daysAgo(1) },
  { id: "c4", ticketId: "4", userId: "u3", text: "Great work! Keep it up.", createdAt: daysAgo(0) },
  { id: "c5", ticketId: "8", userId: "u6", text: "UI design mockups are ready for review.", createdAt: daysAgo(1) },
];
