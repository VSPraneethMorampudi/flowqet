import sequelize from "../config/db.js";
import User from "./user.model.js";
import OtpCode from "./otpCode.model.js";
import Team from "./team.model.js";
import TeamMember from "./teamMember.model.js";
import Project from "./project.model.js";
import Ticket from "./ticket.model.js";
import Comment from "./comment.model.js";
import Attendance from "./attendance.model.js";
import AuditLog from "./auditLog.model.js";
import WorkflowSetting from "./workflowSetting.model.js";
import PermissionsConfig from "./permissionsConfig.model.js";
import Message from "./message.model.js";
import MessageAttachment from "./messageAttachment.model.js";
import ChatGroup from "./chatGroup.model.js";
import GroupMember from "./groupMember.model.js";
import UserStatus from "./userStatus.model.js";

// Associations
User.hasMany(OtpCode, { foreignKey: "userId" });
OtpCode.belongsTo(User, { foreignKey: "userId" });

Team.hasMany(TeamMember, { foreignKey: "teamId" });
TeamMember.belongsTo(Team, { foreignKey: "teamId" });
User.hasMany(TeamMember, { foreignKey: "userId" });
TeamMember.belongsTo(User, { foreignKey: "userId" });

Project.hasMany(Ticket, { foreignKey: "projectId" });
Ticket.belongsTo(Project, { foreignKey: "projectId" });
User.hasMany(Ticket, { foreignKey: "assigneeId", as: "AssignedTickets" });
User.hasMany(Ticket, { foreignKey: "reporterId", as: "ReportedTickets" });
Ticket.belongsTo(User, { foreignKey: "assigneeId", as: "Assignee" });
Ticket.belongsTo(User, { foreignKey: "reporterId", as: "Reporter" });

Ticket.hasMany(Comment, { foreignKey: "ticketId" });
Comment.belongsTo(Ticket, { foreignKey: "ticketId" });
User.hasMany(Comment, { foreignKey: "userId" });
Comment.belongsTo(User, { foreignKey: "userId" });

User.hasMany(Attendance, { foreignKey: "userId" });
Attendance.belongsTo(User, { foreignKey: "userId" });

User.hasMany(Message, { foreignKey: "senderId", as: "SentMessages" });
User.hasMany(Message, { foreignKey: "recipientId", as: "ReceivedMessages" });
Message.belongsTo(User, { foreignKey: "senderId", as: "Sender" });
Message.belongsTo(User, { foreignKey: "recipientId", as: "Recipient" });

Message.hasMany(MessageAttachment, { foreignKey: "messageId" });
MessageAttachment.belongsTo(Message, { foreignKey: "messageId" });

ChatGroup.hasMany(GroupMember, { foreignKey: "groupId" });
GroupMember.belongsTo(ChatGroup, { foreignKey: "groupId" });
User.hasMany(GroupMember, { foreignKey: "userId" });
GroupMember.belongsTo(User, { foreignKey: "userId" });

User.hasOne(UserStatus, { foreignKey: "userId" });
UserStatus.belongsTo(User, { foreignKey: "userId" });

export {
  sequelize,
  User,
  OtpCode,
  Team,
  TeamMember,
  Project,
  Ticket,
  Comment,
  Attendance,
  AuditLog,
  WorkflowSetting,
  PermissionsConfig,
  Message,
  MessageAttachment,
  ChatGroup,
  GroupMember,
  UserStatus,
};
