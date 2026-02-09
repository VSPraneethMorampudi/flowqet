-- Flowqet Database Schema
-- Production-ready consolidated schema
-- Run this file to create all tables for a fresh database installation

-- ============================================
-- USERS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    pin VARCHAR(255),
    role ENUM('Admin', 'Auditor', 'Manager', 'TeamLead', 'Member') NOT NULL,
    designation VARCHAR(255),
    phoneNumber VARCHAR(50),
    avatarUrl TEXT,
    teamId VARCHAR(50),
    reportsTo VARCHAR(50),
    emailNotificationsEnabled TINYINT(1) DEFAULT 1,
    status ENUM('active', 'pending', 'suspended', 'deactivated') DEFAULT 'active',
    deletedAt DATETIME NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_email (email),
    INDEX idx_role (role),
    INDEX idx_teamId (teamId),
    INDEX idx_reportsTo (reportsTo),
    INDEX idx_email_status (email, status),
    INDEX idx_role_status (role, status),
    INDEX idx_users_team (teamId),
    INDEX idx_users_reports_to (reportsTo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- OTP (One-Time Password) TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS otp_codes (
    id VARCHAR(50) PRIMARY KEY,
    userId VARCHAR(50) NOT NULL,
    email VARCHAR(255) NOT NULL,
    otp VARCHAR(6) NOT NULL,
    purpose ENUM('password_change', 'email_verification', 'account_recovery') DEFAULT 'password_change',
    verified TINYINT(1) DEFAULT 0,
    expiresAt DATETIME NOT NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_userId (userId),
    INDEX idx_email (email),
    INDEX idx_otp (otp),
    INDEX idx_expiresAt (expiresAt),
    INDEX idx_userId_purpose (userId, purpose),
    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- TEAMS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS teams (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    leadId VARCHAR(50),
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (leadId) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_leadId (leadId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- TEAM MEMBERS JUNCTION TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS team_members (
    teamId VARCHAR(50) NOT NULL,
    userId VARCHAR(50) NOT NULL,
    PRIMARY KEY (teamId, userId),
    FOREIGN KEY (teamId) REFERENCES teams(id) ON DELETE CASCADE,
    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_teamId (teamId),
    INDEX idx_userId (userId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- PROJECTS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS projects (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    `key` VARCHAR(50) UNIQUE NOT NULL,
    description TEXT,
    color VARCHAR(7),
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_key (`key`),
    INDEX idx_projects_key (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- TICKETS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS tickets (
    id VARCHAR(50) PRIMARY KEY,
    projectId VARCHAR(50) NOT NULL,
    `key` VARCHAR(50) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    status ENUM('Backlog', 'In Progress', 'In Review', 'Blocked', 'Done') DEFAULT 'Backlog',
    priority ENUM('Low', 'Medium', 'High', 'Critical') DEFAULT 'Medium',
    type ENUM('Task', 'Bug', 'Story') DEFAULT 'Task',
    assigneeId VARCHAR(50),
    reporterId VARCHAR(50) NOT NULL,
    tags JSON,
    estimate INT,
    dueDate DATETIME,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (projectId) REFERENCES projects(id) ON DELETE CASCADE,
    FOREIGN KEY (assigneeId) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (reporterId) REFERENCES users(id) ON DELETE RESTRICT,
    INDEX idx_projectId (projectId),
    INDEX idx_assigneeId (assigneeId),
    INDEX idx_reporterId (reporterId),
    INDEX idx_status (status),
    INDEX idx_key (`key`),
    INDEX idx_tickets_assignee_status (assigneeId, status),
    INDEX idx_tickets_project_status (projectId, status),
    INDEX idx_tickets_created_at (createdAt),
    INDEX idx_tickets_updated_at (updatedAt),
    INDEX idx_tickets_reporter (reporterId),
    INDEX idx_tickets_due_date (dueDate),
    INDEX idx_tickets_assignee_created (assigneeId, createdAt),
    INDEX idx_tickets_project_priority (projectId, priority),
    FULLTEXT INDEX ft_title_description (title, description)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- COMMENTS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS comments (
    id VARCHAR(50) PRIMARY KEY,
    ticketId VARCHAR(50) NOT NULL,
    userId VARCHAR(50) NOT NULL,
    text TEXT NOT NULL,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (ticketId) REFERENCES tickets(id) ON DELETE CASCADE,
    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_ticketId (ticketId),
    INDEX idx_userId (userId),
    INDEX idx_comments_ticket_created (ticketId, createdAt),
    INDEX idx_comments_user (userId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- ATTENDANCE TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS attendance (
    id VARCHAR(50) PRIMARY KEY,
    userId VARCHAR(50) NOT NULL,
    date DATE NOT NULL,
    checkInTime DATETIME,
    checkOutTime DATETIME,
    status ENUM('Present', 'Absent', 'Late', 'Half-day', 'On Leave') DEFAULT 'Present',
    workingHours DECIMAL(4, 2) DEFAULT 0.00,
    breakDuration INT DEFAULT 0,
    location VARCHAR(255),
    checkInLocation VARCHAR(255),
    checkOutLocation VARCHAR(255),
    checkInDistance DECIMAL(8, 2),
    checkOutDistance DECIMAL(8, 2),
    checkInOfficeName VARCHAR(255),
    checkOutOfficeName VARCHAR(255),
    notes TEXT,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_userId (userId),
    INDEX idx_date (date),
    INDEX idx_userId_date (userId, date),
    INDEX idx_attendance_user_date (userId, date),
    INDEX idx_attendance_date (date),
    INDEX idx_attendance_status (status),
    INDEX idx_checkInOfficeName (checkInOfficeName),
    INDEX idx_checkOutOfficeName (checkOutOfficeName),
    UNIQUE KEY unique_user_date (userId, date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- AUDIT LOG TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS audit_log (
    id VARCHAR(50) PRIMARY KEY,
    actionType ENUM('user_created', 'user_updated', 'user_deleted', 'user_deactivated', 'user_reactivated', 'user_suspended', 'user_approved') NOT NULL,
    entityType ENUM('user', 'project', 'ticket', 'team', 'system') DEFAULT 'user',
    entityId VARCHAR(50) NOT NULL,
    performedBy VARCHAR(50) NOT NULL,
    performedByName VARCHAR(255),
    targetUserId VARCHAR(50),
    targetUserName VARCHAR(255),
    targetUserEmail VARCHAR(255),
    changes JSON,
    reason TEXT,
    ipAddress VARCHAR(45),
    userAgent TEXT,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_action_type (actionType),
    INDEX idx_entity_type (entityType),
    INDEX idx_entity_id (entityId),
    INDEX idx_performed_by (performedBy),
    INDEX idx_target_user (targetUserId),
    INDEX idx_created_at (createdAt),
    INDEX idx_performed_by_created (performedBy, createdAt)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- WORKFLOW SETTINGS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS workflow_settings (
    id INT PRIMARY KEY AUTO_INCREMENT,
    statuses JSON NOT NULL,
    priorities JSON NOT NULL,
    types JSON NOT NULL,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- PERMISSIONS CONFIG TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS permissions_config (
    id INT PRIMARY KEY AUTO_INCREMENT,
    role ENUM('Admin', 'Auditor', 'Manager', 'TeamLead', 'Member') UNIQUE NOT NULL,
    config JSON NOT NULL,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- MESSAGES TABLE (Chat)
-- ============================================
CREATE TABLE IF NOT EXISTS messages (
    id VARCHAR(50) PRIMARY KEY,
    senderId VARCHAR(50) NOT NULL,
    recipientId VARCHAR(50) NULL,
    groupId VARCHAR(50) NULL,
    content TEXT,
    isRead TINYINT(1) DEFAULT 0,
    messageType ENUM('text', 'emoji', 'gif', 'file') DEFAULT 'text',
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (senderId) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (recipientId) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_sender (senderId),
    INDEX idx_recipient (recipientId),
    INDEX idx_group_id (groupId),
    INDEX idx_sender_recipient (senderId, recipientId),
    INDEX idx_created_at (createdAt)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- MESSAGE ATTACHMENTS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS message_attachments (
    id VARCHAR(50) PRIMARY KEY,
    messageId VARCHAR(50) NOT NULL,
    fileName VARCHAR(255) NOT NULL,
    filePath VARCHAR(500) NOT NULL,
    fileSize INT NOT NULL,
    mimeType VARCHAR(100),
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (messageId) REFERENCES messages(id) ON DELETE CASCADE,
    INDEX idx_message_id (messageId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- CHAT GROUPS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS chat_groups (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    createdBy VARCHAR(50) NOT NULL,
    avatarUrl TEXT,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (createdBy) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_created_by (createdBy)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- GROUP MEMBERS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS group_members (
    id VARCHAR(50) PRIMARY KEY,
    groupId VARCHAR(50) NOT NULL,
    userId VARCHAR(50) NOT NULL,
    role ENUM('admin', 'member') DEFAULT 'member',
    joinedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (groupId) REFERENCES chat_groups(id) ON DELETE CASCADE,
    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY unique_group_user (groupId, userId),
    INDEX idx_group_id (groupId),
    INDEX idx_user_id (userId)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add foreign key for groupId in messages table (if not already added)
-- Note: This is handled in the CREATE TABLE statement above, but kept here for existing databases
-- ALTER TABLE messages 
-- ADD COLUMN IF NOT EXISTS groupId VARCHAR(50) NULL AFTER recipientId,
-- ADD INDEX IF NOT EXISTS idx_group_id (groupId),
-- ADD FOREIGN KEY (groupId) REFERENCES chat_groups(id) ON DELETE CASCADE;

-- ============================================
-- USER STATUS TABLE (Online/Offline/Out of Office)
-- ============================================
CREATE TABLE IF NOT EXISTS user_status (
    userId VARCHAR(50) PRIMARY KEY,
    status ENUM('online', 'offline', 'away', 'out_of_office') DEFAULT 'offline',
    lastSeen DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    statusMessage VARCHAR(255),
    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_status (status),
    INDEX idx_last_seen (lastSeen)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
