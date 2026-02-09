-- Flowqet Initial Data Insert
-- Run this after schema.sql
-- NOTE: This file contains sample data for development/testing
-- For production, use proper password hashing and remove or modify sample data

-- Insert Users
-- NOTE: For production, passwords should be hashed using bcrypt
-- To generate insert_data.sql with hashed passwords, run: php database/generate_insert_data.php > database/insert_data_hashed.sql
-- For existing database, use: database/change_admin_password.php to update admin password to Admin123
-- 
-- IMPORTANT: The passwords below are PLAIN TEXT for initial setup only.
-- After running this, update passwords using the change_admin_password.php script
INSERT INTO users (id, name, email, password, role, designation, phoneNumber, avatarUrl, teamId, status, createdAt) VALUES
('u1', 'Sandeep Tikiriha', 'sandeep@chips.in', 'admin123', 'Admin', 'Project Manager', '+91-9876543210', 'https://api.dicebear.com/7.x/avataaars/svg?seed=Sandeep', NULL, 'active', NOW()),
('u2', 'Harish Sinha', 'harish@chips.in', 'manager123', 'Manager', 'Reporting Manager', '+91-9876543211', 'https://api.dicebear.com/7.x/avataaars/svg?seed=Harish', 't1', 'active', NOW()),
('u3', 'Neha Agrawal', 'neha@chips.in', 'lead123', 'TeamLead', 'Team Lead', '+91-9876543212', 'https://api.dicebear.com/7.x/avataaars/svg?seed=Neha', 't1', 'active', NOW()),
('u4', 'Anudeep Lingala', 'anudeep@chips.in', 'member123', 'Member', 'Sr. Software Developer', '+91-9876543213', 'https://api.dicebear.com/7.x/avataaars/svg?seed=Anudeep', 't1', 'active', NOW()),
('u5', 'Himanshu Upadhyay', 'himanshu@chips.in', 'member123', 'Member', 'GIS Developer', '+91-9876543214', 'https://api.dicebear.com/7.x/avataaars/svg?seed=Himanshu', 't1', 'active', NOW()),
('u6', 'Praneeth Morampudi', 'praneeth@chips.in', 'member123', 'Member', 'UI UX Designer', '+91-9876543215', 'https://api.dicebear.com/7.x/avataaars/svg?seed=Praneeth', 't1', 'active', NOW())
ON DUPLICATE KEY UPDATE updatedAt = NOW();

-- Insert Teams
INSERT INTO teams (id, name, leadId, createdAt) VALUES
('t1', 'State Geo Portal Team', 'u3', NOW())
ON DUPLICATE KEY UPDATE updatedAt = NOW();

-- Insert Team Members
INSERT INTO team_members (teamId, userId) VALUES
('t1', 'u3'),
('t1', 'u4'),
('t1', 'u5'),
('t1', 'u6')
ON DUPLICATE KEY UPDATE teamId = teamId;

-- Insert Projects
INSERT INTO projects (id, name, `key`, description, color, createdAt) VALUES
('p1', 'State Geo Portal', 'SGP', 'State Geo Portal project', '#3B82F6', NOW()),
('p2', 'Mining Department GIS Portal', 'MDG', 'Mining Department GIS Portal', '#10B981', NOW()),
('p3', 'CSIDC Portal', 'CSIDC', 'CSIDC Portal', '#8B5CF6', NOW()),
('p4', 'Education Department Portal', 'EDP', 'Education Department Portal', '#F59E0B', NOW()),
('p5', 'Child and Women Welfare Department Portal', 'CWW', 'Child and Women Welfare Department Portal', '#EF4444', NOW())
ON DUPLICATE KEY UPDATE updatedAt = NOW();

-- Insert Workflow Settings
INSERT INTO workflow_settings (id, statuses, priorities, types) VALUES
(1, 
 '["Backlog", "In Progress", "In Review", "Blocked", "Done"]',
 '["Low", "Medium", "High", "Critical"]',
 '["Task", "Bug", "Story"]'
)
ON DUPLICATE KEY UPDATE updatedAt = NOW();

