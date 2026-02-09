<?php
// API Router for Flowqet
// This file should be in public_html/api/index.php

// Set default timezone to India (IST - Asia/Kolkata)
date_default_timezone_set('Asia/Kolkata');

// Enable error reporting for debugging (disable in production)
error_reporting(E_ALL);
ini_set('display_errors', 0); // Don't display errors, but log them
ini_set('log_errors', 1);

// Start output buffering to catch any unexpected output
ob_start();

// Set CORS headers first (before any output)
// TODO: In production, replace '*' with your actual frontend domain
// Example: header('Access-Control-Allow-Origin: https://yourdomain.com');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Access-Control-Allow-Credentials: false');

// Security headers
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('X-XSS-Protection: 1; mode=block');
// Note: Strict-Transport-Security should be set at web server level (nginx/apache)
// Only set JSON content type if not handling file upload
// Check if this is a file upload request by checking the request path
$isFileUpload = strpos($requestUri, '/upload') !== false || isset($_FILES) && !empty($_FILES);
if (!$isFileUpload) {
    header('Content-Type: application/json');
}

// Handle OPTIONS request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    ob_end_clean();
    http_response_code(200);
    exit();
}

// Load required files with better error handling
$requiredFiles = ['config.php', 'email_service.php', 'validators.php', 'auth.php'];
$optionalFiles = ['audit_logger.php']; // Optional - system works without it
$loadedFiles = [];
$loadErrors = [];

// Load required files
foreach ($requiredFiles as $file) {
    $filePath = __DIR__ . '/' . $file;
    if (!file_exists($filePath)) {
        $loadErrors[] = "File not found: $file (path: $filePath)";
        continue;
    }
    if (!is_readable($filePath)) {
        $loadErrors[] = "File not readable: $file (path: $filePath)";
        continue;
    }
    try {
        require_once $filePath;
        $loadedFiles[] = $file;
    } catch (Throwable $e) {
        $loadErrors[] = "Error loading $file: " . $e->getMessage() . " in " . $e->getFile() . " on line " . $e->getLine();
        error_log("Failed to load $file: " . $e->getMessage());
        error_log("Stack trace: " . $e->getTraceAsString());
    }
}

// Load optional files (don't fail if missing)
foreach ($optionalFiles as $file) {
    $filePath = __DIR__ . '/' . $file;
    if (file_exists($filePath) && is_readable($filePath)) {
        try {
            require_once $filePath;
            $loadedFiles[] = $file;
        } catch (Throwable $e) {
            error_log("Failed to load optional file $file: " . $e->getMessage());
            // Don't add to loadErrors - it's optional
        }
    } else {
        error_log("Optional file not found: $file (audit logging will be disabled)");
    }
}

// If any required files failed to load, return error
if (!empty($loadErrors)) {
    ob_end_clean();
    http_response_code(500);
    header('Content-Type: application/json');
    // Don't expose file paths and loading details to client
    echo json_encode([
        'error' => 'Server configuration error. Please contact administrator.'
    ]);
    exit();
}

// Get the request method and path
$method = $_SERVER['REQUEST_METHOD'];
$requestUri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);

// Remove /api/ prefix and get the path parts
$path = str_replace('/api', '', $requestUri);
$path = trim($path, '/');
$pathParts = array_filter(explode('/', $path));

// Get the resource (users, projects, tickets, etc.)
$resource = isset($pathParts[0]) ? $pathParts[0] : '';
$endpoint = isset($pathParts[1]) ? $pathParts[1] : '';

// Debug logging for route matching (remove in production)
error_log("API Request - Method: $method, Resource: $resource, Endpoint: $endpoint, Path: $path");

// Handle query parameters for specific endpoints
if ($resource === 'comments' && isset($_GET['ticketId'])) {
    $endpoint = $_GET['ticketId'];
}

// Connect to database with retry logic
$pdo = null;
$maxRetries = 3;
$retryCount = 0;

while ($retryCount < $maxRetries && !$pdo) {
    $pdo = getDBConnection();
    if (!$pdo) {
        $retryCount++;
        if ($retryCount < $maxRetries) {
            error_log("Database connection attempt $retryCount failed, retrying...");
            usleep(500000); // Wait 0.5 seconds before retry
        }
    }
}

if (!$pdo) {
    $dbError = getDBLastError();
    error_log("Database connection failed after $maxRetries attempts");
    http_response_code(500);
    header('Content-Type: application/json');
    echo json_encode([
        'error' => 'Database connection failed',
        'message' => 'Unable to connect to database. Please check configuration.',
        'details' => $dbError ? [
            'code' => $dbError['code'] ?? null,
            'host' => $dbError['host'] ?? 'unknown',
            'database' => $dbError['database'] ?? 'unknown',
            'message' => $dbError['message'] ?? 'Unknown error'
        ] : null
    ]);
    exit();
}

// Verify connection is still alive (with error handling)
try {
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    // Simple ping query - use query() not exec() for SELECT statements
    $pdo->query("SELECT 1");
} catch (PDOException $e) {
    error_log("Database connection verification failed: " . $e->getMessage());
    error_log("PDO Error Code: " . $e->getCode());
    // Try to reconnect once
    $pdo = getDBConnection();
    if (!$pdo) {
        $dbError = getDBLastError();
        http_response_code(500);
        header('Content-Type: application/json');
        // Don't expose database connection details to client
        echo json_encode([
            'error' => 'Database connection error. Please try again later.'
        ]);
        exit();
    }
}

// Helper function to send JSON response
function sendJSON($data, $statusCode = 200) {
    // Clear any previous output
    while (ob_get_level() > 0) {
        ob_end_clean();
    }
    
    // Set status code
    http_response_code($statusCode);
    
    // Set headers (only if not already sent)
    if (!headers_sent()) {
        header('Content-Type: application/json; charset=utf-8');
    }
    
    // Encode data to JSON
    $json = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    
    // Check for JSON encoding errors
    if ($json === false) {
        error_log("JSON encoding failed: " . json_last_error_msg());
        error_log("Data that failed to encode: " . print_r($data, true));
        http_response_code(500);
        if (!headers_sent()) {
            header('Content-Type: application/json; charset=utf-8');
        }
        echo json_encode([
            'error' => 'Failed to encode response',
            'json_error' => json_last_error_msg()
        ]);
        exit();
    }
    
    echo $json;
    exit();
}

// Helper function to get request body
function getRequestBody() {
    $input = file_get_contents('php://input');
    $data = json_decode($input, true);
    
    // If JSON decode failed, log error for debugging
    if (json_last_error() !== JSON_ERROR_NONE) {
        error_log("JSON decode error: " . json_last_error_msg());
        error_log("Input received: " . substr($input, 0, 500));
    }
    
    return $data ?: [];
}

try {
    switch ($resource) {
        case 'users':
            if ($method === 'GET') {
                // SECURITY: Require authentication - any authenticated user can view users list
                // But only return basic info for non-admin/manager users
                // This MUST be called before any data is returned
                try {
                $currentUser = Auth::requireAuth($pdo);
                } catch (Exception $e) {
                    // If auth fails, requireAuth should have already sent 401 and exited
                    // But if we get here, something went wrong - fail securely
                    error_log("Auth check failed unexpectedly: " . $e->getMessage());
                    http_response_code(401);
                    header('Content-Type: application/json');
                    echo json_encode(['error' => 'Unauthorized', 'message' => 'Authentication required']);
                    exit();
                }
                
                // Double-check that we have a valid user
                if (!$currentUser || !isset($currentUser['id'])) {
                    error_log("Auth check returned invalid user");
                    http_response_code(401);
                    header('Content-Type: application/json');
                    echo json_encode(['error' => 'Unauthorized', 'message' => 'Authentication required']);
                    exit();
                }
                
                // Check if user is Admin or Manager - they can see all users
                if (in_array($currentUser['role'], ['Admin', 'Manager'])) {
                    // Admins/Managers can see all users, but exclude sensitive fields like PIN status
                    // Check if reportsTo and emailNotificationsEnabled columns exist, handle gracefully
                    try {
                        $stmt = $pdo->query("SELECT id, name, email, role, designation, phoneNumber, avatarUrl, teamId, reportsTo, COALESCE(emailNotificationsEnabled, 1) as emailNotificationsEnabled, status, createdAt, updatedAt FROM users ORDER BY createdAt DESC");
                    } catch (PDOException $e) {
                        // Fallback without reportsTo/emailNotificationsEnabled columns (for older databases)
                        $stmt = $pdo->query("SELECT id, name, email, role, designation, phoneNumber, avatarUrl, teamId, status, createdAt, updatedAt FROM users ORDER BY createdAt DESC");
                    }
                    $users = $stmt->fetchAll();
                    // Remove any PIN-related fields and ensure emailNotificationsEnabled is boolean
                    foreach ($users as &$u) {
                        unset($u['pin']); // Remove PIN status if present
                        if (!isset($u['emailNotificationsEnabled'])) {
                            $u['emailNotificationsEnabled'] = 1;
                        }
                        $u['emailNotificationsEnabled'] = (bool)$u['emailNotificationsEnabled'];
                    }
                } else {
                    // For non-admin/manager users, return only themselves and public info about Admins/Managers
                    // Regular members should NOT see all users - only their own data and basic info about Admins/Managers
                    try {
                        $stmt = $pdo->prepare("SELECT id, name, email, role, designation, phoneNumber, avatarUrl, teamId, reportsTo, COALESCE(emailNotificationsEnabled, 1) as emailNotificationsEnabled, status, createdAt, updatedAt FROM users WHERE id = ? OR role IN ('Admin', 'Manager') ORDER BY createdAt DESC");
                        $stmt->execute([$currentUser['id']]);
                    } catch (PDOException $e) {
                        // Fallback without reportsTo/emailNotificationsEnabled
                        $stmt = $pdo->prepare("SELECT id, name, email, role, designation, phoneNumber, avatarUrl, teamId, status, createdAt, updatedAt FROM users WHERE id = ? OR role IN ('Admin', 'Manager') ORDER BY createdAt DESC");
                        $stmt->execute([$currentUser['id']]);
                    }
                    $users = $stmt->fetchAll();
                    // Remove any PIN-related fields and ensure emailNotificationsEnabled is boolean
                    foreach ($users as &$u) {
                        unset($u['pin']); // Remove PIN status if present
                        if (!isset($u['emailNotificationsEnabled'])) {
                            $u['emailNotificationsEnabled'] = 1;
                        }
                        $u['emailNotificationsEnabled'] = (bool)$u['emailNotificationsEnabled'];
                    }
                }
                sendJSON($users);
            } elseif ($method === 'POST') {
                if ($endpoint === 'approve') {
                    // Approve user endpoint - Admin only
                    $currentUser = Auth::requireRole($pdo, ['Admin']);
                    
                    $data = getRequestBody();
                    $userId = $data['userId'] ?? '';
                    
                    // Validate input
                    if (empty($userId) || !Validators::validateId($userId)) {
                        sendJSON(['error' => 'Invalid user ID'], 400);
                        break;
                    }
                    
                    $stmt = $pdo->prepare("UPDATE users SET status = 'active' WHERE id = ?");
                    $stmt->execute([$userId]);
                    
                    // Log user approval to audit
                    if (class_exists('AuditLogger')) {
                        AuditLogger::logUserApproved($pdo, $userId, $currentUser['id']);
                    }
                    
                    // Get user info for email
                    $userStmt = $pdo->prepare("SELECT email, name FROM users WHERE id = ?");
                    $userStmt->execute([$userId]);
                    $user = $userStmt->fetch();
                    
                    if ($user) {
                        sendApprovalNotification($user['email'], $user['name']);
                    }
                    
                    sendJSON(['success' => true]);
                } elseif ($endpoint === 'upload-avatar') {
                    // Upload profile image - require authentication
                    $currentUser = Auth::requireAuth($pdo);
                    
                    // Check if file was uploaded
                    if (!isset($_FILES['image']) || $_FILES['image']['error'] !== UPLOAD_ERR_OK) {
                        sendJSON(['error' => 'No file uploaded or upload error'], 400);
                        break;
                    }
                    
                    // Validate image file
                    $validation = Validators::validateImageFile($_FILES['image']);
                    if (!$validation['valid']) {
                        sendJSON(['error' => $validation['error']], 400);
                        break;
                    }
                    
                    // Create uploads directory if it doesn't exist
                    // Adjust path based on your server structure
                    // For Hostinger: usually public_html/uploads/avatars/
                    $uploadDir = __DIR__ . '/../uploads/avatars/';
                    if (!is_dir($uploadDir)) {
                        if (!mkdir($uploadDir, 0755, true)) {
                            sendJSON(['error' => 'Failed to create upload directory'], 500);
                            break;
                        }
                    }
                    
                    // Generate secure filename
                    $originalName = $_FILES['image']['name'];
                    $secureFilename = Validators::generateSecureFilename($currentUser['id'], $originalName);
                    $targetPath = $uploadDir . $secureFilename;
                    
                    // Move uploaded file
                    if (!move_uploaded_file($_FILES['image']['tmp_name'], $targetPath)) {
                        sendJSON(['error' => 'Failed to save uploaded file'], 500);
                        break;
                    }
                    
                    // Generate URL (adjust based on your server setup)
                    // For Hostinger: https://flowqet.crafttori.com/uploads/avatars/
                    // Make sure the uploads directory is accessible via web
                    $baseUrl = 'https://flowqet.crafttori.com/uploads/avatars/';
                    $imageUrl = $baseUrl . $secureFilename;
                    
                    // Update user's avatarUrl in database
                    $updateStmt = $pdo->prepare("UPDATE users SET avatarUrl = ? WHERE id = ?");
                    $updateStmt->execute([$imageUrl, $currentUser['id']]);
                    
                    sendJSON(['success' => true, 'url' => $imageUrl, 'avatarUrl' => $imageUrl]);
                } else {
                    // User signup - no auth required
                    $data = getRequestBody();
                    
                    // Validate required fields
                    $required = Validators::validateRequired($data, ['name', 'email', 'password']);
                    if (!empty($required)) {
                        sendJSON(['success' => false, 'error' => 'Missing required fields: ' . implode(', ', $required)], 400);
                        break;
                    }
                    
                    // Validate email
                    if (!Validators::validateEmail($data['email'])) {
                        sendJSON(['success' => false, 'error' => 'Invalid email format'], 400);
                        break;
                    }
                    
                    // Validate password
                    if (!Validators::validatePassword($data['password'])) {
                        sendJSON(['success' => false, 'error' => 'Password must be at least 8 characters with letters and numbers'], 400);
                        break;
                    }
                    
                    // Check if email already exists
                    $checkStmt = $pdo->prepare("SELECT id FROM users WHERE email = ?");
                    $checkStmt->execute([strtolower(trim($data['email']))]);
                    if ($checkStmt->fetch()) {
                        sendJSON(['success' => false, 'error' => 'Email already registered'], 409);
                        break;
                    }
                    
                    // Sanitize inputs
                    $name = Validators::sanitizeString($data['name']);
                    $email = strtolower(trim($data['email']));
                    $password = $data['password']; // Will be hashed
                    $role = $data['role'] ?? 'Member';
                    $status = $data['status'] ?? 'pending';
                    
                    // Validate role
                    if (!Validators::validateRole($role)) {
                        $role = 'Member';
                    }
                    
                    // Hash password
                    $hashedPassword = password_hash($password, PASSWORD_BCRYPT);
                    
                    $userId = $data['id'] ?? uniqid('u');
                    
                    // Validate phone if provided
                    if (isset($data['phoneNumber']) && !empty($data['phoneNumber'])) {
                        if (!Validators::validatePhoneNumber($data['phoneNumber'])) {
                            sendJSON(['success' => false, 'error' => 'Invalid phone number format'], 400);
                            break;
                        }
                    }
                    
                    // Hash PIN if provided
                    $hashedPin = null;
                    if (isset($data['pin']) && !empty($data['pin'])) {
                        // Validate PIN is 6 digits
                        if (preg_match('/^\d{6}$/', $data['pin'])) {
                            $hashedPin = password_hash($data['pin'], PASSWORD_BCRYPT);
                        } else {
                            sendJSON(['success' => false, 'error' => 'PIN must be exactly 6 digits'], 400);
                            break;
                        }
                    }
                    
                    // Handle reportsTo if provided
                    $reportsTo = isset($data['reportsTo']) ? $data['reportsTo'] : null;
                    
                    $stmt = $pdo->prepare("INSERT INTO users (id, name, email, password, pin, role, designation, phoneNumber, avatarUrl, teamId, reportsTo, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
                    $stmt->execute([
                        $userId,
                        $name,
                        $email,
                        $hashedPassword,
                        $hashedPin,
                        $role,
                        isset($data['designation']) ? Validators::sanitizeString($data['designation']) : null,
                        isset($data['phoneNumber']) ? Validators::sanitizeString($data['phoneNumber']) : null,
                        isset($data['avatarUrl']) ? Validators::sanitizeString($data['avatarUrl']) : null,
                        isset($data['teamId']) ? $data['teamId'] : null,
                        $reportsTo,
                        $status
                    ]);
                    
                    // Log user creation to audit (if created by admin)
                    if (isset($currentUser) && $currentUser['role'] === 'Admin' && class_exists('AuditLogger')) {
                        AuditLogger::logUserCreated($pdo, $userId, $currentUser['id'], [
                            'name' => $name,
                            'email' => $email,
                            'role' => $role,
                            'status' => $status,
                            'designation' => isset($data['designation']) ? Validators::sanitizeString($data['designation']) : null
                        ]);
                    }
                    
                    // Send signup notification to user
                    sendSignupNotification($email, $name);
                    
                    // Send notification to all admins
                    $adminStmt = $pdo->query("SELECT email, name FROM users WHERE role = 'Admin' AND status = 'active'");
                    $admins = $adminStmt->fetchAll();
                    foreach ($admins as $admin) {
                        sendAdminNotification($admin['email'], $admin['name'], $email, $name);
                    }
                    
                    sendJSON(['success' => true, 'id' => $userId], 201);
                }
            } elseif ($method === 'PUT') {
                // Require authentication
                $currentUser = Auth::requireAuth($pdo);
                
                $data = getRequestBody();
                
                // Validate required fields
                if (empty($data['id'])) {
                    sendJSON(['error' => 'User ID is required'], 400);
                    break;
                }
                
                // Only Admin can edit other users, users can edit themselves
                if ($currentUser['role'] !== 'Admin' && $currentUser['id'] !== $data['id']) {
                    sendJSON(['error' => 'You can only edit your own profile'], 403);
                    break;
                }
                
                // Only Admin can change roles
                if (isset($data['role']) && $currentUser['role'] !== 'Admin') {
                    unset($data['role']); // Remove role from update if not admin
                }
                
                $oldStatus = null;
                
                // Get old status before update
                $oldStmt = $pdo->prepare("SELECT status, email, name FROM users WHERE id = ?");
                $oldStmt->execute([$data['id']]);
                $oldUser = $oldStmt->fetch();
                if ($oldUser) {
                    $oldStatus = $oldUser['status'];
                } else {
                    sendJSON(['error' => 'User not found'], 404);
                    break;
                }
                
                // Validate email if provided
                if (isset($data['email']) && !Validators::validateEmail($data['email'])) {
                    sendJSON(['error' => 'Invalid email format'], 400);
                    break;
                }
                
                // Validate role if provided
                if (isset($data['role']) && !Validators::validateRole($data['role'])) {
                    sendJSON(['error' => 'Invalid role'], 400);
                    break;
                }
                
                // Validate status if provided
                if (isset($data['status']) && !Validators::validateStatus($data['status'])) {
                    sendJSON(['error' => 'Invalid status'], 400);
                    break;
                }
                
                // Sanitize inputs
                $name = isset($data['name']) ? Validators::sanitizeString($data['name']) : $oldUser['name'];
                $email = isset($data['email']) ? strtolower(trim($data['email'])) : $oldUser['email'];
                $role = isset($data['role']) ? $data['role'] : null;
                $status = isset($data['status']) ? $data['status'] : $oldUser['status'];
                
                // Build update query dynamically
                $updateFields = ['name = ?', 'email = ?', 'status = ?'];
                $updateValues = [$name, $email, $status];
                
                if ($role !== null) {
                    $updateFields[] = 'role = ?';
                    $updateValues[] = $role;
                }
                
                if (isset($data['designation'])) {
                    $updateFields[] = 'designation = ?';
                    $updateValues[] = Validators::sanitizeString($data['designation']);
                }
                
                if (isset($data['phoneNumber'])) {
                    if (!Validators::validatePhoneNumber($data['phoneNumber'])) {
                        sendJSON(['error' => 'Invalid phone number format'], 400);
                        break;
                    }
                    $updateFields[] = 'phoneNumber = ?';
                    $updateValues[] = Validators::sanitizeString($data['phoneNumber']);
                }
                
                if (isset($data['avatarUrl'])) {
                    $updateFields[] = 'avatarUrl = ?';
                    $updateValues[] = Validators::sanitizeString($data['avatarUrl']);
                }
                
                if (isset($data['teamId'])) {
                    $updateFields[] = 'teamId = ?';
                    $updateValues[] = $data['teamId'];
                }
                
                // Handle reportsTo field (can be null to remove reporting relationship)
                if (array_key_exists('reportsTo', $data)) {
                    $updateFields[] = 'reportsTo = ?';
                    // If reportsTo is provided, use it (can be a user ID string or null)
                    $updateValues[] = $data['reportsTo'] ? $data['reportsTo'] : null;
                }
                
                // Handle emailNotificationsEnabled field
                if (array_key_exists('emailNotificationsEnabled', $data)) {
                    $updateFields[] = 'emailNotificationsEnabled = ?';
                    $updateValues[] = $data['emailNotificationsEnabled'] ? 1 : 0;
                }
                
                $updateValues[] = $data['id'];
                
                $stmt = $pdo->prepare("UPDATE users SET " . implode(', ', $updateFields) . " WHERE id = ?");
                $result = $stmt->execute($updateValues);
                
                // Check if update was successful
                if (!$result) {
                    error_log("Failed to update user: " . json_encode($stmt->errorInfo()));
                    sendJSON(['error' => 'Failed to update user'], 500);
                    break;
                }
                
                // Check if any rows were affected
                $rowsAffected = $stmt->rowCount();
                if ($rowsAffected === 0) {
                    error_log("Update query executed but no rows affected for user ID: " . $data['id']);
                    // Still return success as the data might be the same
                }
                
                // Log status changes to audit
                if ($oldStatus !== $status) {
                    if ($oldStatus === 'pending' && $status === 'active') {
                        if (class_exists('AuditLogger')) {
                            AuditLogger::logUserApproved($pdo, $data['id'], $currentUser['id']);
                        }
                        sendApprovalNotification($oldUser['email'], $oldUser['name']);
                    } elseif ($status === 'suspended' && class_exists('AuditLogger')) {
                        AuditLogger::logUserSuspended($pdo, $data['id'], $currentUser['id'], $data['reason'] ?? null);
                    } elseif ($oldStatus === 'suspended' && $status === 'active' && class_exists('AuditLogger')) {
                        AuditLogger::logUserReactivated($pdo, $data['id'], $currentUser['id']);
                    } elseif ($status === 'deactivated' && class_exists('AuditLogger')) {
                        AuditLogger::logUserDeactivated($pdo, $data['id'], $currentUser['id'], $data['reason'] ?? null);
                    } elseif ($oldStatus === 'deactivated' && $status === 'active' && class_exists('AuditLogger')) {
                        AuditLogger::logUserReactivated($pdo, $data['id'], $currentUser['id']);
                    }
                }
                
                // Log user update to audit
                if (class_exists('AuditLogger')) {
                    $oldUserFull = $pdo->prepare("SELECT * FROM users WHERE id = ?");
                    $oldUserFull->execute([$data['id']]);
                    $oldUserData = $oldUserFull->fetch();
                    
                    if ($oldUserData) {
                        $newUserData = array_merge($oldUserData, $data);
                        AuditLogger::logUserUpdated($pdo, $data['id'], $currentUser['id'], $oldUserData, $newUserData);
                    }
                }
                
                sendJSON(['success' => true, 'message' => 'User updated successfully']);
            } elseif ($method === 'DELETE') {
                // Require Admin role
                $currentUser = Auth::requireRole($pdo, ['Admin']);
                
                $id = $endpoint;
                
                if (empty($id) || !Validators::validateId($id)) {
                    sendJSON(['error' => 'Invalid user ID'], 400);
                    break;
                }
                
                // Prevent self-deletion
                if ($currentUser['id'] === $id) {
                    sendJSON(['error' => 'Cannot delete your own account'], 400);
                    break;
                }
                
                $data = getRequestBody();
                $reason = $data['reason'] ?? null;
                $action = $data['action'] ?? 'deactivate'; // 'deactivate' or 'delete'
                
                if ($action === 'delete') {
                    // Hard delete - log first, then delete
                    if (class_exists('AuditLogger')) {
                        AuditLogger::logUserDeleted($pdo, $id, $currentUser['id'], $reason);
                    }
                    $stmt = $pdo->prepare("DELETE FROM users WHERE id = ?");
                    $stmt->execute([$id]);
                } else {
                    // Soft delete - deactivate user
                    $stmt = $pdo->prepare("UPDATE users SET status = 'deactivated' WHERE id = ?");
                    $stmt->execute([$id]);
                    if (class_exists('AuditLogger')) {
                        AuditLogger::logUserDeactivated($pdo, $id, $currentUser['id'], $reason);
                    }
                }
                
                sendJSON(['success' => true, 'message' => $action === 'delete' ? 'User deleted successfully' : 'User deactivated successfully']);
            }
            break;

        case 'projects':
            if ($method === 'GET') {
                // Require authentication
                $currentUser = Auth::requireAuth($pdo);
                
                // Access control: Admins and Managers can see all projects
                // Regular users should only see projects they're involved with (via tickets)
                if (in_array($currentUser['role'], ['Admin', 'Manager'])) {
                    // Admins/Managers can see all projects
                    $stmt = $pdo->query("SELECT * FROM projects ORDER BY createdAt DESC");
                } else {
                    // Regular users: only see projects they have tickets in
                    $stmt = $pdo->prepare("SELECT DISTINCT p.* FROM projects p 
                        INNER JOIN tickets t ON p.id = t.projectId 
                        WHERE t.assigneeId = ? OR t.reporterId = ? 
                        ORDER BY p.createdAt DESC");
                    $stmt->execute([$currentUser['id'], $currentUser['id']]);
                }
                $projects = $stmt->fetchAll();
                sendJSON($projects);
            } elseif ($method === 'POST') {
                // Require Admin or Manager role
                $currentUser = Auth::requireRole($pdo, ['Admin', 'Manager']);
                
                $data = getRequestBody();
                
                // Validate required fields
                $required = Validators::validateRequired($data, ['name', 'key']);
                if (!empty($required)) {
                    sendJSON(['error' => 'Missing required fields: ' . implode(', ', $required)], 400);
                    break;
                }
                
                // Sanitize inputs
                $name = Validators::sanitizeString($data['name']);
                $key = Validators::sanitizeString($data['key']);
                $description = isset($data['description']) ? Validators::sanitizeString($data['description']) : null;
                $color = isset($data['color']) ? Validators::sanitizeString($data['color']) : '#3B82F6';
                
                // Validate color format
                if (!preg_match('/^#[0-9A-Fa-f]{6}$/', $color)) {
                    $color = '#3B82F6';
                }
                
                // Check if key already exists
                $checkStmt = $pdo->prepare("SELECT id FROM projects WHERE `key` = ?");
                $checkStmt->execute([$key]);
                if ($checkStmt->fetch()) {
                    sendJSON(['error' => 'Project key already exists'], 409);
                    break;
                }
                
                $projectId = $data['id'] ?? uniqid('p');
                
                $stmt = $pdo->prepare("INSERT INTO projects (id, name, `key`, description, color) VALUES (?, ?, ?, ?, ?)");
                $stmt->execute([
                    $projectId,
                    $name,
                    $key,
                    $description,
                    $color
                ]);
                sendJSON(['success' => true, 'id' => $projectId], 201);
            } elseif ($method === 'PUT') {
                // Require Admin or Manager role
                $currentUser = Auth::requireRole($pdo, ['Admin', 'Manager']);
                
                $data = getRequestBody();
                
                if (empty($data['id'])) {
                    sendJSON(['error' => 'Project ID is required'], 400);
                    break;
                }
                
                // Sanitize inputs
                $name = Validators::sanitizeString($data['name']);
                $key = Validators::sanitizeString($data['key']);
                $description = isset($data['description']) ? Validators::sanitizeString($data['description']) : null;
                $color = isset($data['color']) ? Validators::sanitizeString($data['color']) : '#3B82F6';
                
                // Validate color format
                if (!preg_match('/^#[0-9A-Fa-f]{6}$/', $color)) {
                    $color = '#3B82F6';
                }
                
                // Check if key already exists for another project
                $checkStmt = $pdo->prepare("SELECT id FROM projects WHERE `key` = ? AND id != ?");
                $checkStmt->execute([$key, $data['id']]);
                if ($checkStmt->fetch()) {
                    sendJSON(['error' => 'Project key already exists'], 409);
                    break;
                }
                
                $stmt = $pdo->prepare("UPDATE projects SET name=?, `key`=?, description=?, color=? WHERE id=?");
                $stmt->execute([
                    $name,
                    $key,
                    $description,
                    $color,
                    $data['id']
                ]);
                sendJSON(['success' => true]);
            } elseif ($method === 'DELETE') {
                // Require Admin role
                $currentUser = Auth::requireRole($pdo, ['Admin']);
                
                $id = $endpoint;
                
                if (empty($id) || !Validators::validateId($id)) {
                    sendJSON(['error' => 'Invalid project ID'], 400);
                    break;
                }
                
                $stmt = $pdo->prepare("DELETE FROM projects WHERE id = ?");
                $stmt->execute([$id]);
                sendJSON(['success' => true]);
            }
            break;

        case 'tickets':
            if ($method === 'GET') {
                // Require authentication
                $currentUser = Auth::requireAuth($pdo);
                
                // Access control: Users should only see tickets they're assigned to, reported, or have permission for
                if (in_array($currentUser['role'], ['Admin', 'Manager', 'TeamLead'])) {
                    // Admins, Managers, and TeamLeads can see all tickets
                    $stmt = $pdo->query("SELECT * FROM tickets ORDER BY createdAt DESC");
                } else {
                    // Regular members: only see tickets assigned to them or reported by them
                    $stmt = $pdo->prepare("SELECT * FROM tickets 
                        WHERE assigneeId = ? OR reporterId = ? 
                        ORDER BY createdAt DESC");
                    $stmt->execute([$currentUser['id'], $currentUser['id']]);
                }
                $tickets = $stmt->fetchAll();
                // Convert JSON tags to array
                foreach ($tickets as &$ticket) {
                    $ticket['tags'] = json_decode($ticket['tags'] ?? '[]', true);
                }
                sendJSON($tickets);
            } elseif ($method === 'POST') {
                // Require authentication
                $currentUser = Auth::requireAuth($pdo);
                
                $data = getRequestBody();
                
                // Validate required fields
                $required = Validators::validateRequired($data, ['projectId', 'key', 'title', 'reporterId']);
                if (!empty($required)) {
                    sendJSON(['error' => 'Missing required fields: ' . implode(', ', $required)], 400);
                    break;
                }
                
                // Sanitize inputs
                $title = Validators::sanitizeString($data['title']);
                $description = isset($data['description']) ? Validators::sanitizeString($data['description']) : null;
                $status = $data['status'] ?? 'Backlog';
                $priority = $data['priority'] ?? 'Medium';
                $type = $data['type'] ?? 'Task';
                
                // Validate status, priority, type
                if (!Validators::validateTicketStatus($status)) {
                    $status = 'Backlog';
                }
                if (!Validators::validateTicketPriority($priority)) {
                    $priority = 'Medium';
                }
                if (!Validators::validateTicketType($type)) {
                    $type = 'Task';
                }
                
                // Sanitize tags
                $tags = isset($data['tags']) && is_array($data['tags']) ? Validators::sanitizeStringArray($data['tags']) : [];
                
                $ticketId = $data['id'] ?? uniqid('t');
                
                $stmt = $pdo->prepare("INSERT INTO tickets (id, projectId, `key`, title, description, status, priority, type, assigneeId, reporterId, tags, estimate, dueDate) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
                $stmt->execute([
                    $ticketId,
                    $data['projectId'],
                    Validators::sanitizeString($data['key']),
                    $title,
                    $description,
                    $status,
                    $priority,
                    $type,
                    isset($data['assigneeId']) ? $data['assigneeId'] : null,
                    $data['reporterId'],
                    json_encode($tags),
                    isset($data['estimate']) ? intval($data['estimate']) : null,
                    isset($data['dueDate']) ? $data['dueDate'] : null
                ]);
                
                // Send email notification to assignee if ticket is assigned and they have email notifications enabled
                if (isset($data['assigneeId']) && $data['assigneeId']) {
                    try {
                        $assigneeStmt = $pdo->prepare("SELECT email, name, emailNotificationsEnabled FROM users WHERE id = ?");
                        $assigneeStmt->execute([$data['assigneeId']]);
                        $assignee = $assigneeStmt->fetch();
                        
                        if ($assignee && ($assignee['emailNotificationsEnabled'] ?? 1) == 1) {
                            $ticketUrl = "https://flowqet.crafttori.com/tickets?ticket=" . $ticketId;
                            sendNotificationEmail(
                                $assignee['email'],
                                $assignee['name'],
                                "New Ticket Assignment",
                                "You've been assigned to " . Validators::sanitizeString($data['key']),
                                "You have been assigned to ticket " . Validators::sanitizeString($data['key']) . ": " . $title,
                                Validators::sanitizeString($data['key']),
                                $ticketUrl
                            );
                        }
                    } catch (Exception $e) {
                        // Don't fail ticket creation if email sending fails
                        error_log("Failed to send ticket assignment notification email: " . $e->getMessage());
                    }
                }
                
                sendJSON(['success' => true, 'id' => $ticketId], 201);
            } elseif ($method === 'PUT') {
                // Require authentication
                $currentUser = Auth::requireAuth($pdo);
                
                $data = getRequestBody();
                
                if (empty($data['id'])) {
                    sendJSON(['error' => 'Ticket ID is required'], 400);
                    break;
                }
                
                // Sanitize inputs
                $title = Validators::sanitizeString($data['title']);
                $description = isset($data['description']) ? Validators::sanitizeString($data['description']) : null;
                $status = $data['status'] ?? 'Backlog';
                $priority = $data['priority'] ?? 'Medium';
                $type = $data['type'] ?? 'Task';
                
                // Validate status, priority, type
                if (!Validators::validateTicketStatus($status)) {
                    sendJSON(['error' => 'Invalid ticket status'], 400);
                    break;
                }
                if (!Validators::validateTicketPriority($priority)) {
                    sendJSON(['error' => 'Invalid ticket priority'], 400);
                    break;
                }
                if (!Validators::validateTicketType($type)) {
                    sendJSON(['error' => 'Invalid ticket type'], 400);
                    break;
                }
                
                // Sanitize tags
                $tags = isset($data['tags']) && is_array($data['tags']) ? Validators::sanitizeStringArray($data['tags']) : [];
                
                // Get old ticket data to check if assignee changed
                $oldTicketStmt = $pdo->prepare("SELECT assigneeId, status FROM tickets WHERE id = ?");
                $oldTicketStmt->execute([$data['id']]);
                $oldTicket = $oldTicketStmt->fetch();
                
                $stmt = $pdo->prepare("UPDATE tickets SET projectId=?, `key`=?, title=?, description=?, status=?, priority=?, type=?, assigneeId=?, reporterId=?, tags=?, estimate=?, dueDate=? WHERE id=?");
                $stmt->execute([
                    $data['projectId'],
                    Validators::sanitizeString($data['key']),
                    $title,
                    $description,
                    $status,
                    $priority,
                    $type,
                    isset($data['assigneeId']) ? $data['assigneeId'] : null,
                    $data['reporterId'],
                    json_encode($tags),
                    isset($data['estimate']) ? intval($data['estimate']) : null,
                    isset($data['dueDate']) ? $data['dueDate'] : null,
                    $data['id']
                ]);
                
                // Send email notification if assignee changed or status changed significantly
                try {
                    $newAssigneeId = isset($data['assigneeId']) ? $data['assigneeId'] : null;
                    
                    // Notify if assignee changed
                    if ($newAssigneeId && $newAssigneeId !== ($oldTicket['assigneeId'] ?? null)) {
                        $assigneeStmt = $pdo->prepare("SELECT email, name, emailNotificationsEnabled FROM users WHERE id = ?");
                        $assigneeStmt->execute([$newAssigneeId]);
                        $assignee = $assigneeStmt->fetch();
                        
                        if ($assignee && ($assignee['emailNotificationsEnabled'] ?? 1) == 1) {
                            $ticketUrl = "https://flowqet.crafttori.com/tickets?ticket=" . $data['id'];
                            sendNotificationEmail(
                                $assignee['email'],
                                $assignee['name'],
                                "Ticket Assignment",
                                "You've been assigned to " . Validators::sanitizeString($data['key']),
                                "You have been assigned to ticket " . Validators::sanitizeString($data['key']) . ": " . $title,
                                Validators::sanitizeString($data['key']),
                                $ticketUrl
                            );
                        }
                    }
                    
                    // Notify assignee if status changed to Done
                    if ($status === 'Done' && $oldTicket && $oldTicket['status'] !== 'Done' && $newAssigneeId) {
                        $assigneeStmt = $pdo->prepare("SELECT email, name, emailNotificationsEnabled FROM users WHERE id = ?");
                        $assigneeStmt->execute([$newAssigneeId]);
                        $assignee = $assigneeStmt->fetch();
                        
                        if ($assignee && ($assignee['emailNotificationsEnabled'] ?? 1) == 1) {
                            $ticketUrl = "https://flowqet.crafttori.com/tickets?ticket=" . $data['id'];
                            sendNotificationEmail(
                                $assignee['email'],
                                $assignee['name'],
                                "Ticket Completed",
                                "Ticket " . Validators::sanitizeString($data['key']) . " marked as Done",
                                "Ticket " . Validators::sanitizeString($data['key']) . ": " . $title . " has been marked as Done.",
                                Validators::sanitizeString($data['key']),
                                $ticketUrl
                            );
                        }
                    }
                } catch (Exception $e) {
                    // Don't fail ticket update if email sending fails
                    error_log("Failed to send ticket update notification email: " . $e->getMessage());
                }
                
                sendJSON(['success' => true]);
            } elseif ($method === 'DELETE') {
                // Require Admin or Manager role
                $currentUser = Auth::requireRole($pdo, ['Admin', 'Manager']);
                
                $id = $endpoint;
                
                if (empty($id) || !Validators::validateId($id)) {
                    sendJSON(['error' => 'Invalid ticket ID'], 400);
                    break;
                }
                
                $stmt = $pdo->prepare("DELETE FROM tickets WHERE id = ?");
                $stmt->execute([$id]);
                sendJSON(['success' => true]);
            }
            break;

        case 'teams':
            if ($method === 'GET') {
                // Require authentication
                $currentUser = Auth::requireAuth($pdo);
                
                $stmt = $pdo->query("
                    SELECT t.*, 
                           GROUP_CONCAT(tm.userId) as memberIds
                    FROM teams t
                    LEFT JOIN team_members tm ON t.id = tm.teamId
                    GROUP BY t.id
                ");
                $teams = $stmt->fetchAll();
                foreach ($teams as &$team) {
                    $team['memberIds'] = $team['memberIds'] ? explode(',', $team['memberIds']) : [];
                }
                sendJSON($teams);
            }
            break;

        case 'comments':
            if ($method === 'GET') {
                // Require authentication
                $currentUser = Auth::requireAuth($pdo);
                
                $ticketId = $_GET['ticketId'] ?? null;
                if ($ticketId) {
                    if (!Validators::validateId($ticketId)) {
                        sendJSON(['error' => 'Invalid ticket ID'], 400);
                        break;
                    }
                    // Verify user has access to this ticket before showing comments
                    $ticketAccessStmt = $pdo->prepare("SELECT id FROM tickets WHERE id = ? AND (assigneeId = ? OR reporterId = ? OR ? IN ('Admin', 'Manager', 'TeamLead'))");
                    $ticketAccessStmt->execute([$ticketId, $currentUser['id'], $currentUser['id'], $currentUser['role']]);
                    if (!$ticketAccessStmt->fetch()) {
                        sendJSON(['error' => 'Access denied to this ticket'], 403);
                        break;
                    }
                    $stmt = $pdo->prepare("SELECT * FROM comments WHERE ticketId = ? ORDER BY createdAt ASC");
                    $stmt->execute([$ticketId]);
                } else {
                    // If no ticketId, only return comments for tickets the user has access to
                    if (in_array($currentUser['role'], ['Admin', 'Manager', 'TeamLead'])) {
                        // Admins, Managers, TeamLeads can see all comments
                        $stmt = $pdo->query("SELECT * FROM comments ORDER BY createdAt DESC");
                    } else {
                        // Regular members: only see comments for tickets they're involved with
                        $stmt = $pdo->prepare("SELECT c.* FROM comments c 
                            INNER JOIN tickets t ON c.ticketId = t.id 
                            WHERE t.assigneeId = ? OR t.reporterId = ? 
                            ORDER BY c.createdAt DESC");
                        $stmt->execute([$currentUser['id'], $currentUser['id']]);
                    }
                }
                $comments = $stmt->fetchAll();
                sendJSON($comments);
            } elseif ($method === 'POST') {
                // Require authentication
                $currentUser = Auth::requireAuth($pdo);
                
                $data = getRequestBody();
                
                // Validate required fields
                $required = Validators::validateRequired($data, ['ticketId', 'text']);
                if (!empty($required)) {
                    sendJSON(['error' => 'Missing required fields: ' . implode(', ', $required)], 400);
                    break;
                }
                
                // Use authenticated user's ID
                $userId = $currentUser['id'];
                
                // Sanitize text
                $text = Validators::sanitizeString($data['text']);
                
                if (empty($text)) {
                    sendJSON(['error' => 'Comment text cannot be empty'], 400);
                    break;
                }
                
                $commentId = $data['id'] ?? uniqid('c');
                
                $stmt = $pdo->prepare("INSERT INTO comments (id, ticketId, userId, text) VALUES (?, ?, ?, ?)");
                $stmt->execute([
                    $commentId,
                    $data['ticketId'],
                    $userId,
                    $text
                ]);
                
                // Send email notification to ticket assignee/reporter if they have email notifications enabled
                try {
                    // Get ticket details
                    $ticketStmt = $pdo->prepare("SELECT * FROM tickets WHERE id = ?");
                    $ticketStmt->execute([$data['ticketId']]);
                    $ticket = $ticketStmt->fetch();
                    
                    if ($ticket) {
                        // Get commenter name
                        $commenterStmt = $pdo->prepare("SELECT name FROM users WHERE id = ?");
                        $commenterStmt->execute([$userId]);
                        $commenter = $commenterStmt->fetch();
                        $commenterName = $commenter ? $commenter['name'] : 'Someone';
                        
                        // Get users to notify (assignee and reporter, but not the commenter)
                        $usersToNotify = [];
                        if ($ticket['assigneeId'] && $ticket['assigneeId'] !== $userId) {
                            $usersToNotify[] = $ticket['assigneeId'];
                        }
                        if ($ticket['reporterId'] && $ticket['reporterId'] !== $userId && $ticket['reporterId'] !== $ticket['assigneeId']) {
                            $usersToNotify[] = $ticket['reporterId'];
                        }
                        
                        // Send emails to users who have email notifications enabled
                        foreach ($usersToNotify as $notifyUserId) {
                            $userStmt = $pdo->prepare("SELECT email, name, emailNotificationsEnabled FROM users WHERE id = ?");
                            $userStmt->execute([$notifyUserId]);
                            $notifyUser = $userStmt->fetch();
                            
                            if ($notifyUser && ($notifyUser['emailNotificationsEnabled'] ?? 1) == 1) {
                                $ticketUrl = "https://flowqet.crafttori.com/tickets?ticket=" . $ticket['id'];
                                sendNotificationEmail(
                                    $notifyUser['email'],
                                    $notifyUser['name'],
                                    "New Comment",
                                    "New comment on " . $ticket['key'],
                                    $commenterName . " commented on ticket " . $ticket['key'] . ": " . $ticket['title'],
                                    $ticket['key'],
                                    $ticketUrl
                                );
                            }
                        }
                    }
                } catch (Exception $e) {
                    // Don't fail comment creation if email sending fails
                    error_log("Failed to send comment notification email: " . $e->getMessage());
                }
                
                sendJSON(['success' => true, 'id' => $commentId], 201);
            }
            break;

        case 'auth':
            if ($method === 'GET' && $endpoint === 'verify') {
                // Verify token and return current user
                $user = Auth::getCurrentUser($pdo);
                if ($user) {
                    // Remove sensitive fields from response
                    unset($user['password']);
                    unset($user['pin']); // Don't expose PIN status
                    
                    // Return only essential user information
                    // Note: Some fields like id, email, name, role are necessary for app functionality
                    // but they will be visible in network panel (this is standard for web apps)
                    $safeUser = [
                        'id' => $user['id'] ?? null,
                        'name' => $user['name'] ?? null,
                        'email' => $user['email'] ?? null,
                        'role' => $user['role'] ?? null,
                        'status' => $user['status'] ?? null,
                        'designation' => $user['designation'] ?? null,
                        'avatarUrl' => $user['avatarUrl'] ?? null,
                        'teamId' => $user['teamId'] ?? null,
                    ];
                    
                    sendJSON([
                        'success' => true,
                        'user' => $safeUser
                    ]);
                } else {
                    sendJSON([
                        'success' => false,
                        'error' => 'Token not found or invalid'
                    ], 401);
                }
            } elseif ($method === 'GET' && $endpoint === 'test') {
                // Test endpoint to verify token extraction
                $user = Auth::getCurrentUser($pdo);
                if ($user) {
                    sendJSON([
                        'success' => true,
                        'message' => 'Token verified successfully',
                        'user' => [
                            'id' => $user['id'],
                            'email' => $user['email'],
                            'role' => $user['role']
                        ]
                    ]);
                } else {
                    sendJSON([
                        'success' => false,
                        'error' => 'Token not found or invalid',
                        'debug' => [
                            'HTTP_AUTHORIZATION' => $_SERVER['HTTP_AUTHORIZATION'] ?? 'not set',
                            'REDIRECT_HTTP_AUTHORIZATION' => $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? 'not set',
                            'getallheaders_available' => function_exists('getallheaders'),
                            'apache_request_headers_available' => function_exists('apache_request_headers')
                        ]
                    ], 401);
                }
            } elseif ($method === 'POST' && $endpoint === 'login-pin') {
                // PIN-based login
                if (!ob_get_level()) {
                    ob_start();
                }
                
                try {
                    $input = file_get_contents('php://input');
                    $data = json_decode($input, true);
                    
                    if (json_last_error() !== JSON_ERROR_NONE) {
                        if (ob_get_level()) ob_end_clean();
                        sendJSON([
                            'success' => false, 
                            'error' => 'Invalid JSON in request body',
                            'json_error' => json_last_error_msg()
                        ], 400);
                        exit;
                    }
                    
                    // Validate required fields
                    if (empty($data['email']) || empty($data['pin'])) {
                        if (ob_get_level()) ob_end_clean();
                        sendJSON(['success' => false, 'error' => 'Email and PIN are required'], 400);
                        exit;
                    }
                    
                    // Validate email format
                    if (!Validators::validateEmail($data['email'])) {
                        if (ob_get_level()) ob_end_clean();
                        sendJSON(['success' => false, 'error' => 'Invalid email format'], 400);
                        exit;
                    }
                    
                    // Validate PIN is 6 digits
                    if (!preg_match('/^\d{6}$/', $data['pin'])) {
                        if (ob_get_level()) ob_end_clean();
                        sendJSON(['success' => false, 'error' => 'PIN must be exactly 6 digits'], 400);
                        exit;
                    }
                    
                    // Get user by email
                    $email = strtolower(trim($data['email']));
                    $stmt = $pdo->prepare("SELECT id, name, email, pin, role, designation, phoneNumber, avatarUrl, teamId, status, createdAt, updatedAt FROM users WHERE email = ?");
                    $stmt->execute([$email]);
                    $user = $stmt->fetch(PDO::FETCH_ASSOC);
                    
                    if (!$user) {
                        if (ob_get_level()) ob_end_clean();
                        sendJSON(['success' => false, 'error' => 'Invalid credentials'], 401);
                        exit;
                    }
                    
                    // Check if PIN is set
                    if (empty($user['pin'])) {
                        if (ob_get_level()) ob_end_clean();
                        sendJSON(['success' => false, 'error' => 'PIN not set for this account. Please use password login.'], 401);
                        exit;
                    }
                    
                    // Verify PIN
                    if (!password_verify($data['pin'], $user['pin'])) {
                        if (ob_get_level()) ob_end_clean();
                        sendJSON(['success' => false, 'error' => 'Invalid PIN'], 401);
                        exit;
                    }
                    
                    // Check user status
                    if ($user['status'] === 'pending') {
                        if (ob_get_level()) ob_end_clean();
                        sendJSON(['success' => false, 'error' => 'Account pending approval'], 403);
                        exit;
                    }
                    
                    if ($user['status'] === 'suspended') {
                        if (ob_get_level()) ob_end_clean();
                        sendJSON(['success' => false, 'error' => 'Account suspended'], 403);
                        exit;
                    }
                    
                    // Remove sensitive data
                    unset($user['pin']);
                    unset($user['password']);
                    
                    // Generate token
                    $token = Auth::generateToken($user['id'], $user['role'], $user['email']);
                    
                    // Store token in database (if tokens table exists)
                    try {
                        $tokenStmt = $pdo->prepare("INSERT INTO tokens (userId, token, expiresAt) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 30 DAY)) ON DUPLICATE KEY UPDATE token = ?, expiresAt = DATE_ADD(NOW(), INTERVAL 30 DAY)");
                        $tokenStmt->execute([$user['id'], $token, $token]);
                    } catch (PDOException $e) {
                        // Tokens table might not exist, that's okay - JWT is stateless
                        error_log("Tokens table not available: " . $e->getMessage());
                    }
                    
                    // Don't include PIN status in response - it's sensitive information
                    
                    if (ob_get_level()) {
                        ob_end_clean();
                    }
                    
                    sendJSON([
                        'success' => true,
                        'user' => $user,
                        'token' => $token
                    ]);
                    
                } catch (PDOException $e) {
                    if (ob_get_level()) {
                        ob_end_clean();
                    }
                    error_log("PIN Login PDO error: " . $e->getMessage());
                    // Don't expose database error details to client
                    sendJSON([
                        'success' => false, 
                        'error' => 'An error occurred during login. Please try again.'
                    ], 500);
                } catch (Exception $e) {
                    if (ob_get_level()) {
                        ob_end_clean();
                    }
                    error_log("PIN Login error: " . $e->getMessage());
                    // Don't expose exception details to client
                    sendJSON([
                        'success' => false, 
                        'error' => 'An error occurred during login. Please try again.'
                    ], 500);
                }
            } elseif ($method === 'POST' && $endpoint === 'login') {
                // Start output buffering to catch any unexpected output
                if (!ob_get_level()) {
                    ob_start();
                }
                
                try {
                    // Get and validate request body
                    $input = file_get_contents('php://input');
                    $data = json_decode($input, true);
                    
                    if (json_last_error() !== JSON_ERROR_NONE) {
                        if (ob_get_level()) ob_end_clean();
                        sendJSON([
                            'success' => false, 
                            'error' => 'Invalid JSON in request body',
                            'json_error' => json_last_error_msg()
                        ], 400);
                        exit; // Use exit to ensure we stop here
                    }
                    
                    // Validate required fields
                    if (empty($data['email']) || empty($data['password'])) {
                        if (ob_get_level()) ob_end_clean();
                        sendJSON(['success' => false, 'error' => 'Email and password are required'], 400);
                        exit;
                    }
                    
                    // Validate email format
                    if (!Validators::validateEmail($data['email'])) {
                        if (ob_get_level()) ob_end_clean();
                        sendJSON(['success' => false, 'error' => 'Invalid email format'], 400);
                        exit;
                    }
                    
                    // Get user by email - use simpler query first, then add pin/reportsTo separately
                    $email = strtolower(trim($data['email']));
                    $stmt = $pdo->prepare("SELECT id, name, email, password, role, designation, phoneNumber, avatarUrl, teamId, status, createdAt, updatedAt FROM users WHERE email = ?");
                    $stmt->execute([$email]);
                    $user = $stmt->fetch(PDO::FETCH_ASSOC);
                    
                    if (!$user) {
                        if (ob_get_level()) ob_end_clean();
                        sendJSON(['success' => false, 'error' => 'Invalid credentials'], 401);
                        exit;
                    }
                    
                    // Verify password
                    if (!password_verify($data['password'], $user['password'])) {
                        if (ob_get_level()) ob_end_clean();
                        sendJSON(['success' => false, 'error' => 'Invalid credentials'], 401);
                        exit;
                    }
                    
                    // Check user status
                    if ($user['status'] === 'pending') {
                        if (ob_get_level()) ob_end_clean();
                        sendJSON(['success' => false, 'error' => 'Account pending approval'], 403);
                        exit;
                    }
                    
                    if ($user['status'] === 'suspended') {
                        if (ob_get_level()) ob_end_clean();
                        sendJSON(['success' => false, 'error' => 'Account suspended'], 403);
                        exit;
                    }
                    
                    // Get reportsTo separately (handle gracefully if column doesn't exist)
                    $user['reportsTo'] = null;
                    try {
                        $reportsStmt = $pdo->prepare("SELECT reportsTo FROM users WHERE id = ?");
                        $reportsStmt->execute([$user['id']]);
                        $reportsData = $reportsStmt->fetch(PDO::FETCH_ASSOC);
                        if ($reportsData && isset($reportsData['reportsTo'])) {
                            $user['reportsTo'] = $reportsData['reportsTo'];
                        }
                    } catch (PDOException $e) {
                        // reportsTo column doesn't exist, keep as null
                        $user['reportsTo'] = null;
                    }
                    
                    // Generate JWT token
                    $token = Auth::generateToken($user['id'], $user['role'], $user['email']);
                    
                    // Remove sensitive data from response - never send passwords or PIN status
                    unset($user['password']);
                    unset($user['pin']); // Don't expose PIN status
                    
                    // Ensure all values are JSON-serializable and properly formatted
                    foreach ($user as $key => $value) {
                        // Convert "NULL" string to actual null
                        if ($value === 'NULL' || $value === 'null' || $value === '') {
                            $user[$key] = null;
                        }
                        // Handle resources
                        if (is_resource($value)) {
                            $user[$key] = null;
                        }
                    }
                    
                    // Clean any output buffer and send response
                    if (ob_get_level()) {
                        ob_end_clean();
                    }
                    
                    sendJSON([
                        'success' => true,
                        'user' => $user,
                        'token' => $token
                    ]);
                    
                } catch (PDOException $e) {
                    if (ob_get_level()) {
                        ob_end_clean();
                    }
                    error_log("Login PDO error: " . $e->getMessage());
                    error_log("PDO Error Code: " . $e->getCode());
                    error_log("PDO File: " . $e->getFile() . " Line: " . $e->getLine());
                    // Don't expose database error details to client
                    sendJSON([
                        'success' => false, 
                        'error' => 'An error occurred during login. Please try again.'
                    ], 500);
                } catch (Exception $e) {
                    if (ob_get_level()) {
                        ob_end_clean();
                    }
                    error_log("Login error: " . $e->getMessage());
                    error_log("Stack trace: " . $e->getTraceAsString());
                    error_log("File: " . $e->getFile() . " Line: " . $e->getLine());
                    // Don't expose exception details to client
                    sendJSON([
                        'success' => false, 
                        'error' => 'An error occurred during login. Please try again.'
                    ], 500);
                } catch (Error $e) {
                    // Catch PHP 7+ fatal errors
                    if (ob_get_level()) {
                        ob_end_clean();
                    }
                    error_log("Login fatal error: " . $e->getMessage());
                    error_log("File: " . $e->getFile() . " Line: " . $e->getLine());
                    // Don't expose fatal error details to client
                    sendJSON([
                        'success' => false, 
                        'error' => 'An error occurred during login. Please try again.'
                    ], 500);
                }
            } elseif ($method === 'POST' && $endpoint === 'check-email') {
                // Check if email exists (for forgot password flow)
                $data = getRequestBody();
                $email = $data['email'] ?? '';
                
                if (empty($email)) {
                    sendJSON(['success' => false, 'error' => 'Email is required'], 400);
                    break;
                }
                
                // Validate email format
                if (!Validators::validateEmail($email)) {
                    sendJSON(['success' => false, 'error' => 'Invalid email format'], 400);
                    break;
                }
                
                // Check if user exists
                $stmt = $pdo->prepare("SELECT id, email, status FROM users WHERE email = ?");
                $stmt->execute([strtolower(trim($email))]);
                $user = $stmt->fetch();
                
                if (!$user) {
                    sendJSON(['success' => false, 'error' => 'No account found with this email address'], 404);
                    break;
                }
                
                // Check if account is active
                if ($user['status'] === 'pending') {
                    sendJSON(['success' => false, 'error' => 'Your account is pending approval. Please contact an administrator.'], 403);
                    break;
                }
                
                if ($user['status'] === 'suspended') {
                    sendJSON(['success' => false, 'error' => 'Your account has been suspended. Please contact an administrator.'], 403);
                    break;
                }
                
                sendJSON(['success' => true, 'message' => 'Email found']);
            } elseif ($method === 'POST' && $endpoint === 'reset-password') {
                $data = getRequestBody();
                $email = $data['email'] ?? '';
                $newPassword = $data['newPassword'] ?? '';
                
                if (empty($email) || empty($newPassword)) {
                    sendJSON(['success' => false, 'error' => 'Email and new password are required'], 400);
                    break;
                }
                
                // Normalize email (lowercase and trim)
                $email = strtolower(trim($email));
                
                // Validate email
                if (!Validators::validateEmail($email)) {
                    sendJSON(['success' => false, 'error' => 'Invalid email format'], 400);
                    break;
                }
                
                // Validate password strength
                if (!Validators::validatePassword($newPassword)) {
                    sendJSON(['success' => false, 'error' => 'Password must be at least 8 characters with letters and numbers'], 400);
                    break;
                }
                
                // Check if user exists - use case-insensitive comparison
                // Try exact match first
                $stmt = $pdo->prepare("SELECT id, email, status FROM users WHERE LOWER(TRIM(email)) = ?");
                $stmt->execute([$email]);
                $user = $stmt->fetch();
                
                // If not found, try without LOWER/TRIM (for compatibility)
                if (!$user) {
                    $stmt = $pdo->prepare("SELECT id, email, status FROM users WHERE email = ?");
                    $stmt->execute([$email]);
                    $user = $stmt->fetch();
                }
                
                if (!$user) {
                    // Log for debugging
                    error_log("Password reset failed: User not found for email: " . $email);
                    sendJSON(['success' => false, 'error' => 'No account found with this email address'], 404);
                    break;
                }
                
                // Check account status
                if ($user['status'] === 'pending') {
                    sendJSON(['success' => false, 'error' => 'Your account is pending approval. Please contact an administrator.'], 403);
                    break;
                }
                
                if ($user['status'] === 'suspended') {
                    sendJSON(['success' => false, 'error' => 'Your account has been suspended. Please contact an administrator.'], 403);
                    break;
                }
                
                // Hash new password
                $hashedPassword = password_hash($newPassword, PASSWORD_BCRYPT);
                
                // Update password
                $updateStmt = $pdo->prepare("UPDATE users SET password = ? WHERE email = ?");
                $result = $updateStmt->execute([$hashedPassword, strtolower(trim($email))]);
                
                if ($result) {
                    sendJSON(['success' => true, 'message' => 'Password reset successfully']);
                } else {
                    sendJSON(['success' => false, 'error' => 'Failed to reset password'], 500);
                }
            } elseif ($method === 'POST' && $endpoint === 'set-pin') {
                // Require authentication
                $currentUser = Auth::requireAuth($pdo);
                
                $data = getRequestBody();
                $pin = $data['pin'] ?? '';
                
                if (empty($pin)) {
                    sendJSON(['success' => false, 'error' => 'PIN is required'], 400);
                    break;
                }
                
                // Validate PIN is 6 digits
                if (!preg_match('/^\d{6}$/', $pin)) {
                    sendJSON(['success' => false, 'error' => 'PIN must be exactly 6 digits'], 400);
                    break;
                }
                
                // Hash PIN
                $hashedPin = password_hash($pin, PASSWORD_BCRYPT);
                
                // Update PIN for current user
                $updateStmt = $pdo->prepare("UPDATE users SET pin = ? WHERE id = ?");
                $result = $updateStmt->execute([$hashedPin, $currentUser['id']]);
                
                if ($result) {
                    sendJSON(['success' => true, 'message' => 'PIN set successfully']);
                } else {
                    sendJSON(['success' => false, 'error' => 'Failed to set PIN'], 500);
                }
            } elseif ($method === 'POST' && $endpoint === 'verify-pin') {
                // Require authentication
                $currentUser = Auth::requireAuth($pdo);
                
                $data = getRequestBody();
                $pin = $data['pin'] ?? '';
                
                if (empty($pin)) {
                    sendJSON(['success' => false, 'error' => 'PIN is required'], 400);
                    break;
                }
                
                // Get user's PIN from database
                $stmt = $pdo->prepare("SELECT pin FROM users WHERE id = ?");
                $stmt->execute([$currentUser['id']]);
                $user = $stmt->fetch();
                
                if (!$user || empty($user['pin'])) {
                    sendJSON(['success' => false, 'error' => 'PIN not set'], 404);
                    break;
                }
                
                // Verify PIN
                if (password_verify($pin, $user['pin'])) {
                    sendJSON(['success' => true, 'message' => 'PIN verified']);
                } else {
                    sendJSON(['success' => false, 'error' => 'Incorrect PIN'], 401);
                }
            } elseif ($method === 'POST' && $endpoint === 'send-password-otp') {
                // Require authentication
                $currentUser = Auth::requireAuth($pdo);
                
                // Get user's email
                $stmt = $pdo->prepare("SELECT email, name FROM users WHERE id = ?");
                $stmt->execute([$currentUser['id']]);
                $user = $stmt->fetch();
                
                if (!$user || empty($user['email'])) {
                    sendJSON(['success' => false, 'error' => 'User email not found'], 404);
                    break;
                }
                
                // Generate 6-digit OTP
                $otp = str_pad((string)rand(0, 999999), 6, '0', STR_PAD_LEFT);
                
                // Store OTP in database (expires in 10 minutes)
                $otpId = uniqid('otp_');
                $expiresAt = date('Y-m-d H:i:s', strtotime('+10 minutes'));
                
                // Delete any existing OTPs for this user and purpose
                $deleteStmt = $pdo->prepare("DELETE FROM otp_codes WHERE userId = ? AND purpose = 'password_change'");
                $deleteStmt->execute([$currentUser['id']]);
                
                // Insert new OTP
                $insertStmt = $pdo->prepare("INSERT INTO otp_codes (id, userId, email, otp, purpose, expiresAt) VALUES (?, ?, ?, ?, 'password_change', ?)");
                $insertStmt->execute([$otpId, $currentUser['id'], $user['email'], $otp, $expiresAt]);
                
                // Send OTP email
                $emailSent = sendOtpEmail($user['email'], $user['name'], $otp);
                
                if ($emailSent) {
                    sendJSON(['success' => true, 'message' => 'OTP sent to your email address']);
                } else {
                    // Still return success even if email fails (for testing)
                    // In production, you might want to log this
                    error_log("Failed to send OTP email to: " . $user['email']);
                    sendJSON(['success' => true, 'message' => 'OTP sent to your email address']);
                }
            } elseif ($method === 'POST' && $endpoint === 'verify-password-otp') {
                // Require authentication
                $currentUser = Auth::requireAuth($pdo);
                
                $data = getRequestBody();
                $otp = $data['otp'] ?? '';
                
                if (empty($otp)) {
                    sendJSON(['success' => false, 'error' => 'OTP is required'], 400);
                    break;
                }
                
                // Verify OTP
                $stmt = $pdo->prepare("SELECT id, verified, expiresAt FROM otp_codes WHERE userId = ? AND otp = ? AND purpose = 'password_change' AND verified = 0 ORDER BY createdAt DESC LIMIT 1");
                $stmt->execute([$currentUser['id'], $otp]);
                $otpRecord = $stmt->fetch();
                
                if (!$otpRecord) {
                    sendJSON(['success' => false, 'error' => 'Invalid OTP'], 401);
                    break;
                }
                
                // Check if OTP expired
                if (strtotime($otpRecord['expiresAt']) < time()) {
                    sendJSON(['success' => false, 'error' => 'OTP has expired. Please request a new one.'], 401);
                    break;
                }
                
                // Mark OTP as verified
                $updateStmt = $pdo->prepare("UPDATE otp_codes SET verified = 1 WHERE id = ?");
                $updateStmt->execute([$otpRecord['id']]);
                
                sendJSON(['success' => true, 'message' => 'OTP verified successfully']);
            } elseif ($method === 'POST' && $endpoint === 'change-password') {
                // Require authentication
                $currentUser = Auth::requireAuth($pdo);
                
                $data = getRequestBody();
                $otp = $data['otp'] ?? '';
                $newPassword = $data['newPassword'] ?? '';
                
                if (empty($otp) || empty($newPassword)) {
                    sendJSON(['success' => false, 'error' => 'OTP and new password are required'], 400);
                    break;
                }
                
                // Validate password strength
                if (!Validators::validatePassword($newPassword)) {
                    sendJSON(['success' => false, 'error' => 'Password must be at least 8 characters with letters and numbers'], 400);
                    break;
                }
                
                // Verify OTP is valid and verified
                $stmt = $pdo->prepare("SELECT id FROM otp_codes WHERE userId = ? AND otp = ? AND purpose = 'password_change' AND verified = 1 AND expiresAt > NOW() ORDER BY createdAt DESC LIMIT 1");
                $stmt->execute([$currentUser['id'], $otp]);
                $otpRecord = $stmt->fetch();
                
                if (!$otpRecord) {
                    sendJSON(['success' => false, 'error' => 'Invalid or expired OTP. Please request a new one.'], 401);
                    break;
                }
                
                // Hash new password
                $hashedPassword = password_hash($newPassword, PASSWORD_BCRYPT);
                
                // Update password
                $updateStmt = $pdo->prepare("UPDATE users SET password = ? WHERE id = ?");
                $result = $updateStmt->execute([$hashedPassword, $currentUser['id']]);
                
                if ($result) {
                    // Delete used OTP
                    $deleteStmt = $pdo->prepare("DELETE FROM otp_codes WHERE id = ?");
                    $deleteStmt->execute([$otpRecord['id']]);
                    
                    sendJSON(['success' => true, 'message' => 'Password changed successfully']);
                } else {
                    sendJSON(['success' => false, 'error' => 'Failed to change password'], 500);
                }
            }
            break;

        case 'attendance':
            if ($method === 'GET') {
                // Require authentication
                $currentUser = Auth::requireAuth($pdo);
                
                // Get query parameters
                $userId = $_GET['userId'] ?? null;
                $date = $_GET['date'] ?? null;
                $startDate = $_GET['startDate'] ?? null;
                $endDate = $_GET['endDate'] ?? null;
                
                // If no userId specified, use current user's ID
                // Admin and Manager can view all users' attendance
                if (!$userId) {
                    $userId = $currentUser['id'];
                } else {
                    // Check if user has permission to view other users' attendance
                    if (!in_array($currentUser['role'], ['Admin', 'Manager']) && $userId !== $currentUser['id']) {
                        sendJSON(['error' => 'You do not have permission to view this attendance'], 403);
                        break;
                    }
                }
                
                // Build query based on parameters
                if ($date) {
                    // Get attendance for specific date
                    $stmt = $pdo->prepare("SELECT * FROM attendance WHERE userId = ? AND date = ? ORDER BY createdAt DESC");
                    $stmt->execute([$userId, $date]);
                } elseif ($startDate && $endDate) {
                    // Get attendance for date range
                    $stmt = $pdo->prepare("SELECT * FROM attendance WHERE userId = ? AND date BETWEEN ? AND ? ORDER BY date DESC, createdAt DESC");
                    $stmt->execute([$userId, $startDate, $endDate]);
                } else {
                    // Get all attendance for user (limit to last 30 days if no date specified)
                    $stmt = $pdo->prepare("SELECT * FROM attendance WHERE userId = ? AND date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY) ORDER BY date DESC, createdAt DESC");
                    $stmt->execute([$userId]);
                }
                
                $attendance = $stmt->fetchAll();
                
                // Convert workingHours to float
                foreach ($attendance as &$record) {
                    $record['workingHours'] = $record['workingHours'] ? (float)$record['workingHours'] : 0;
                    $record['breakDuration'] = $record['breakDuration'] ? (int)$record['breakDuration'] : 0;
                }
                
                sendJSON($attendance);
            } elseif ($method === 'POST') {
                // Require authentication
                $currentUser = Auth::requireAuth($pdo);
                
                $data = getRequestBody();
                $action = $data['action'] ?? ''; // 'check-in' or 'check-out'
                
                if (empty($action) || !in_array($action, ['check-in', 'check-out'])) {
                    sendJSON(['error' => 'Invalid action. Must be "check-in" or "check-out"'], 400);
                    break;
                }
                
                // Use current user's ID (users can only check in/out for themselves)
                $userId = $currentUser['id'];
                $today = date('Y-m-d');
                $now = date('Y-m-d H:i:s');
                
                if ($action === 'check-in') {
                    // Check if already checked in today
                    $checkStmt = $pdo->prepare("SELECT id, checkInTime FROM attendance WHERE userId = ? AND date = ?");
                    $checkStmt->execute([$userId, $today]);
                    $existing = $checkStmt->fetch();
                    
                    if ($existing && $existing['checkInTime']) {
                        sendJSON(['error' => 'Already checked in today'], 400);
                        break;
                    }
                    
                    // Location is required for check-in
                    if (empty($data['location'])) {
                        sendJSON(['error' => 'Location is required for check-in'], 400);
                        break;
                    }
                    
                    $location = Validators::sanitizeString($data['location']);
                    if ($location) {
                        // Parse location (format: "latitude, longitude")
                        $locationParts = explode(',', $location);
                        if (count($locationParts) === 2) {
                            $userLat = floatval(trim($locationParts[0]));
                            $userLon = floatval(trim($locationParts[1]));
                            
                            // Office locations - users can check in/out at any of these locations
                            $officeLocations = [
                                [
                                    'name' => 'CHiPS CBD Naya Raipur',
                                    'lat' => 21.171085,
                                    'lon' => 81.771662,
                                    'radius' => 80
                                ],
                                [
                                    'name' => 'CHiPS Civil Lines',
                                    'lat' => 21.24002342378984,
                                    'lon' => 81.64831339933444,
                                    'radius' => 80
                                ]
                            ];
                            
                            $maxRadius = 80; // 80 meters
                            $earthRadius = 6371000; // Earth radius in meters
                            $minDistance = PHP_INT_MAX;
                            $nearestOffice = null;
                            
                            // Check distance to all office locations
                            foreach ($officeLocations as $office) {
                                $latDiff = deg2rad($userLat - $office['lat']);
                                $lonDiff = deg2rad($userLon - $office['lon']);
                            $a = sin($latDiff / 2) * sin($latDiff / 2) +
                                     cos(deg2rad($office['lat'])) * cos(deg2rad($userLat)) *
                                 sin($lonDiff / 2) * sin($lonDiff / 2);
                            $c = 2 * atan2(sqrt($a), sqrt(1 - $a));
                            $distance = $earthRadius * $c;
                            
                                if ($distance < $minDistance) {
                                    $minDistance = $distance;
                                    $nearestOffice = $office;
                                }
                            }
                            
                            // Check if within range of nearest office
                            if ($minDistance > $maxRadius) {
                                sendJSON([
                                    'error' => 'Location out of range',
                                    'message' => "You are " . round($minDistance) . " meters away from the nearest office. Please be within {$maxRadius} meters of either office location.",
                                    'distance' => round($minDistance)
                                ], 400);
                                break;
                            }
                            
                            // Store check-in location details for audit
                            $checkInLocation = $location;
                            $checkInDistance = round($minDistance, 2);
                            $checkInOfficeName = $nearestOffice['name'];
                        } else {
                            $checkInLocation = $location;
                            $checkInDistance = null;
                            $checkInOfficeName = null;
                        }
                    } else {
                        $checkInLocation = null;
                        $checkInDistance = null;
                        $checkInOfficeName = null;
                    }
                    
                    // Create or update attendance record
                    if ($existing) {
                        // Update existing record
                        $stmt = $pdo->prepare("UPDATE attendance SET checkInTime = ?, status = 'Present', location = ?, checkInLocation = ?, checkInDistance = ?, checkInOfficeName = ?, updatedAt = ? WHERE id = ?");
                        $stmt->execute([$now, 'Present', $location, $checkInLocation ?? null, $checkInDistance ?? null, $checkInOfficeName ?? null, $now, $existing['id']]);
                        $attendanceId = $existing['id'];
                    } else {
                        // Create new record
                        $attendanceId = $data['id'] ?? uniqid('att');
                        $notes = isset($data['notes']) ? Validators::sanitizeString($data['notes']) : null;
                        
                        $stmt = $pdo->prepare("INSERT INTO attendance (id, userId, date, checkInTime, status, location, checkInLocation, checkInDistance, checkInOfficeName, notes) VALUES (?, ?, ?, ?, 'Present', ?, ?, ?, ?, ?)");
                        $stmt->execute([$attendanceId, $userId, $today, $now, $location, $checkInLocation ?? null, $checkInDistance ?? null, $checkInOfficeName ?? null, $notes]);
                    }
                    
                    // Get the created/updated record
                    $getStmt = $pdo->prepare("SELECT * FROM attendance WHERE id = ?");
                    $getStmt->execute([$attendanceId]);
                    $record = $getStmt->fetch();
                    $record['workingHours'] = $record['workingHours'] ? (float)$record['workingHours'] : 0;
                    $record['breakDuration'] = $record['breakDuration'] ? (int)$record['breakDuration'] : 0;
                    
                    sendJSON(['success' => true, 'attendance' => $record], 201);
                } else { // check-out
                    // Get today's attendance record
                    $checkStmt = $pdo->prepare("SELECT id, checkInTime, checkOutTime FROM attendance WHERE userId = ? AND date = ?");
                    $checkStmt->execute([$userId, $today]);
                    $existing = $checkStmt->fetch();
                    
                    if (!$existing || !$existing['checkInTime']) {
                        sendJSON(['error' => 'Please check in first'], 400);
                        break;
                    }
                    
                    if ($existing['checkOutTime']) {
                        sendJSON(['error' => 'Already checked out today'], 400);
                        break;
                    }
                    
                    // Location is required for check-out
                    if (empty($data['location'])) {
                        sendJSON(['error' => 'Location is required for check-out'], 400);
                        break;
                    }
                    
                    $location = Validators::sanitizeString($data['location']);
                    if ($location) {
                        // Parse location (format: "latitude, longitude")
                        $locationParts = explode(',', $location);
                        if (count($locationParts) === 2) {
                            $userLat = floatval(trim($locationParts[0]));
                            $userLon = floatval(trim($locationParts[1]));
                            
                            // Office locations - users can check in/out at any of these locations
                            $officeLocations = [
                                [
                                    'name' => 'CHiPS CBD Naya Raipur',
                                    'lat' => 21.171085,
                                    'lon' => 81.771662,
                                    'radius' => 80
                                ],
                                [
                                    'name' => 'CHiPS Civil Lines',
                                    'lat' => 21.24002342378984,
                                    'lon' => 81.64831339933444,
                                    'radius' => 80
                                ]
                            ];
                            
                            $maxRadius = 80; // 80 meters
                            $earthRadius = 6371000; // Earth radius in meters
                            $minDistance = PHP_INT_MAX;
                            $nearestOffice = null;
                            
                            // Check distance to all office locations
                            foreach ($officeLocations as $office) {
                                $latDiff = deg2rad($userLat - $office['lat']);
                                $lonDiff = deg2rad($userLon - $office['lon']);
                            $a = sin($latDiff / 2) * sin($latDiff / 2) +
                                     cos(deg2rad($office['lat'])) * cos(deg2rad($userLat)) *
                                 sin($lonDiff / 2) * sin($lonDiff / 2);
                            $c = 2 * atan2(sqrt($a), sqrt(1 - $a));
                            $distance = $earthRadius * $c;
                            
                                if ($distance < $minDistance) {
                                    $minDistance = $distance;
                                    $nearestOffice = $office;
                                }
                            }
                            
                            // Check if within range of nearest office
                            if ($minDistance > $maxRadius) {
                                sendJSON([
                                    'error' => 'Location out of range',
                                    'message' => "You are " . round($minDistance) . " meters away from the nearest office. Please be within {$maxRadius} meters of either office location.",
                                    'distance' => round($minDistance)
                                ], 400);
                                break;
                            }
                            
                            // Store check-out location details for audit
                            $checkOutLocation = $location;
                            $checkOutDistance = round($minDistance, 2);
                            $checkOutOfficeName = $nearestOffice['name'];
                        } else {
                            $checkOutLocation = $location;
                            $checkOutDistance = null;
                            $checkOutOfficeName = null;
                        }
                    } else {
                        $checkOutLocation = null;
                        $checkOutDistance = null;
                        $checkOutOfficeName = null;
                    }
                    
                    // Calculate working hours
                    $checkInTime = new DateTime($existing['checkInTime']);
                    $checkOutTime = new DateTime($now);
                    $diff = $checkInTime->diff($checkOutTime);
                    $workingHours = $diff->h + ($diff->i / 60) + ($diff->s / 3600);
                    
                    // Subtract break duration if provided
                    $breakDuration = isset($data['breakDuration']) ? (int)$data['breakDuration'] : 0;
                    if ($breakDuration > 0) {
                        $workingHours -= ($breakDuration / 60);
                    }
                    
                    // Ensure working hours is not negative
                    $workingHours = max(0, $workingHours);
                    
                    // Update attendance record with check-out location details
                    if ($location) {
                        $stmt = $pdo->prepare("UPDATE attendance SET checkOutTime = ?, workingHours = ?, breakDuration = ?, location = ?, checkOutLocation = ?, checkOutDistance = ?, checkOutOfficeName = ?, updatedAt = ? WHERE id = ?");
                        $stmt->execute([$now, $workingHours, $breakDuration, $location, $checkOutLocation ?? null, $checkOutDistance ?? null, $checkOutOfficeName ?? null, $now, $existing['id']]);
                    } else {
                        $stmt = $pdo->prepare("UPDATE attendance SET checkOutTime = ?, workingHours = ?, breakDuration = ?, updatedAt = ? WHERE id = ?");
                        $stmt->execute([$now, $workingHours, $breakDuration, $now, $existing['id']]);
                    }
                    
                    // Get the updated record
                    $getStmt = $pdo->prepare("SELECT * FROM attendance WHERE id = ?");
                    $getStmt->execute([$existing['id']]);
                    $record = $getStmt->fetch();
                    $record['workingHours'] = $record['workingHours'] ? (float)$record['workingHours'] : 0;
                    $record['breakDuration'] = $record['breakDuration'] ? (int)$record['breakDuration'] : 0;
                    
                    sendJSON(['success' => true, 'attendance' => $record]);
                }
            } elseif ($method === 'PUT') {
                // Require authentication
                $currentUser = Auth::requireAuth($pdo);
                
                $data = getRequestBody();
                
                if (empty($data['id'])) {
                    sendJSON(['error' => 'Attendance ID is required'], 400);
                    break;
                }
                
                // Get existing attendance record
                $getStmt = $pdo->prepare("SELECT userId FROM attendance WHERE id = ?");
                $getStmt->execute([$data['id']]);
                $existing = $getStmt->fetch();
                
                if (!$existing) {
                    sendJSON(['error' => 'Attendance record not found'], 404);
                    break;
                }
                
                // Only Admin, Manager can edit attendance, or users can edit their own
                if (!in_array($currentUser['role'], ['Admin', 'Manager']) && $existing['userId'] !== $currentUser['id']) {
                    sendJSON(['error' => 'You do not have permission to edit this attendance'], 403);
                    break;
                }
                
                // Build update query dynamically
                $updateFields = [];
                $updateValues = [];
                
                if (isset($data['checkInTime'])) {
                    $updateFields[] = 'checkInTime = ?';
                    $updateValues[] = $data['checkInTime'];
                }
                
                if (isset($data['checkOutTime'])) {
                    $updateFields[] = 'checkOutTime = ?';
                    $updateValues[] = $data['checkOutTime'];
                }
                
                if (isset($data['status'])) {
                    $allowedStatuses = ['Present', 'Absent', 'Late', 'Half-day', 'On Leave'];
                    if (in_array($data['status'], $allowedStatuses)) {
                        $updateFields[] = 'status = ?';
                        $updateValues[] = $data['status'];
                    }
                }
                
                if (isset($data['workingHours'])) {
                    $updateFields[] = 'workingHours = ?';
                    $updateValues[] = (float)$data['workingHours'];
                }
                
                if (isset($data['breakDuration'])) {
                    $updateFields[] = 'breakDuration = ?';
                    $updateValues[] = (int)$data['breakDuration'];
                }
                
                if (isset($data['location'])) {
                    $updateFields[] = 'location = ?';
                    $updateValues[] = Validators::sanitizeString($data['location']);
                }
                
                if (isset($data['notes'])) {
                    $updateFields[] = 'notes = ?';
                    $updateValues[] = Validators::sanitizeString($data['notes']);
                }
                
                if (empty($updateFields)) {
                    sendJSON(['error' => 'No fields to update'], 400);
                    break;
                }
                
                $updateFields[] = 'updatedAt = ?';
                $updateValues[] = date('Y-m-d H:i:s');
                $updateValues[] = $data['id'];
                
                $stmt = $pdo->prepare("UPDATE attendance SET " . implode(', ', $updateFields) . " WHERE id = ?");
                $stmt->execute($updateValues);
                
                // Get the updated record
                $getStmt = $pdo->prepare("SELECT * FROM attendance WHERE id = ?");
                $getStmt->execute([$data['id']]);
                $record = $getStmt->fetch();
                $record['workingHours'] = $record['workingHours'] ? (float)$record['workingHours'] : 0;
                $record['breakDuration'] = $record['breakDuration'] ? (int)$record['breakDuration'] : 0;
                
                sendJSON(['success' => true, 'attendance' => $record]);
            } elseif ($method === 'GET' && $endpoint === 'stats') {
                // Get attendance statistics
                $currentUser = Auth::requireAuth($pdo);
                
                $userId = $_GET['userId'] ?? $currentUser['id'];
                $startDate = $_GET['startDate'] ?? date('Y-m-d', strtotime('-30 days'));
                $endDate = $_GET['endDate'] ?? date('Y-m-d');
                
                // Check permissions
                if (!in_array($currentUser['role'], ['Admin', 'Manager']) && $userId !== $currentUser['id']) {
                    sendJSON(['error' => 'You do not have permission to view this statistics'], 403);
                    break;
                }
                
                // Get statistics
                $stmt = $pdo->prepare("
                    SELECT 
                        COUNT(*) as totalDays,
                        SUM(CASE WHEN status = 'Present' THEN 1 ELSE 0 END) as presentDays,
                        SUM(CASE WHEN status = 'Absent' THEN 1 ELSE 0 END) as absentDays,
                        SUM(CASE WHEN status = 'Late' THEN 1 ELSE 0 END) as lateDays,
                        SUM(CASE WHEN status = 'Half-day' THEN 1 ELSE 0 END) as halfDays,
                        SUM(CASE WHEN status = 'On Leave' THEN 1 ELSE 0 END) as leaveDays,
                        AVG(workingHours) as avgWorkingHours,
                        SUM(workingHours) as totalWorkingHours
                    FROM attendance 
                    WHERE userId = ? AND date BETWEEN ? AND ?
                ");
                $stmt->execute([$userId, $startDate, $endDate]);
                $stats = $stmt->fetch();
                
                // Convert to proper types
                $stats['totalDays'] = (int)$stats['totalDays'];
                $stats['presentDays'] = (int)$stats['presentDays'];
                $stats['absentDays'] = (int)$stats['absentDays'];
                $stats['lateDays'] = (int)$stats['lateDays'];
                $stats['halfDays'] = (int)$stats['halfDays'];
                $stats['leaveDays'] = (int)$stats['leaveDays'];
                $stats['avgWorkingHours'] = $stats['avgWorkingHours'] ? round((float)$stats['avgWorkingHours'], 2) : 0;
                $stats['totalWorkingHours'] = $stats['totalWorkingHours'] ? round((float)$stats['totalWorkingHours'], 2) : 0;
                
                sendJSON($stats);
            }
            break;

        case 'messages':
            if ($method === 'GET') {
                // Get messages - require authentication
                $currentUser = Auth::requireAuth($pdo);
                
                // Get conversation with a specific user or group
                $otherUserId = $_GET['userId'] ?? '';
                $groupId = $_GET['groupId'] ?? '';
                
                if (!empty($groupId)) {
                    // Get group messages
                    $limit = isset($_GET['limit']) ? (int)$_GET['limit'] : 50;
                    $offset = isset($_GET['offset']) ? (int)$_GET['offset'] : 0;
                    
                    // Verify user is member
                    $memberCheck = $pdo->prepare("SELECT id FROM group_members WHERE groupId = ? AND userId = ?");
                    $memberCheck->execute([$groupId, $currentUser['id']]);
                    if (!$memberCheck->fetch()) {
                        sendJSON(['error' => 'You are not a member of this group'], 403);
                        break;
                    }
                    
                    $stmt = $pdo->prepare("
                        SELECT m.*, 
                               u.name as senderName, u.avatarUrl as senderAvatar,
                               ma.id as attachmentId, ma.fileName, ma.filePath, ma.fileSize, ma.mimeType
                        FROM messages m
                        INNER JOIN users u ON m.senderId = u.id
                        LEFT JOIN message_attachments ma ON m.id = ma.messageId
                        WHERE m.groupId = ?
                        ORDER BY m.createdAt DESC
                        LIMIT ? OFFSET ?
                    ");
                    $stmt->execute([$groupId, $limit, $offset]);
                    $messages = $stmt->fetchAll(PDO::FETCH_ASSOC);
                    sendJSON($messages);
                } elseif (empty($otherUserId)) {
                    // Get all conversations (list of users you've chatted with)
                    // Only get direct messages (not group messages)
                    try {
                        // First, check if groupId column exists
                        $columnCheckStmt = $pdo->prepare("
                            SELECT COLUMN_NAME 
                            FROM INFORMATION_SCHEMA.COLUMNS 
                            WHERE TABLE_NAME = 'messages' 
                            AND COLUMN_NAME = 'groupId' 
                            AND TABLE_SCHEMA = DATABASE()
                        ");
                        $columnCheckStmt->execute();
                        $hasGroupIdColumn = $columnCheckStmt->fetch(PDO::FETCH_ASSOC) !== false;
                        
                        // Build the query dynamically based on column existence
                        $whereClause = "(senderId = ? OR recipientId = ?)";
                        if ($hasGroupIdColumn) {
                            $whereClause .= " AND groupId IS NULL";
                        }
                        
                        // First, get all unique user IDs from messages
                        $userIdsStmt = $pdo->prepare("
                            SELECT DISTINCT 
                                CASE 
                                    WHEN senderId = ? THEN recipientId 
                                    ELSE senderId 
                                END as userId
                            FROM messages
                            WHERE $whereClause
                            AND (CASE WHEN senderId = ? THEN recipientId ELSE senderId END) IS NOT NULL
                        ");
                        $userIdsStmt->execute([$currentUser['id'], $currentUser['id'], $currentUser['id'], $currentUser['id']]);
                        $userIds = $userIdsStmt->fetchAll(PDO::FETCH_COLUMN);
                        
                        $conversations = [];
                        
                        foreach ($userIds as $userId) {
                            if (!$userId || $userId === $currentUser['id']) continue;
                            
                            // Get user info
                            $userStmt = $pdo->prepare("SELECT id, name, email, avatarUrl, role FROM users WHERE id = ?");
                            $userStmt->execute([$userId]);
                            $user = $userStmt->fetch(PDO::FETCH_ASSOC);
                            
                            if (!$user) continue;
                            
                            // Get last message
                            $lastMsgWhereClause = "((senderId = ? AND recipientId = ?) OR (senderId = ? AND recipientId = ?))";
                            if ($hasGroupIdColumn) {
                                $lastMsgWhereClause .= " AND groupId IS NULL";
                            }
                            $lastMsgStmt = $pdo->prepare("
                                SELECT content, createdAt 
                                FROM messages 
                                WHERE $lastMsgWhereClause
                                ORDER BY createdAt DESC 
                                LIMIT 1
                            ");
                            $lastMsgStmt->execute([$currentUser['id'], $userId, $userId, $currentUser['id']]);
                            $lastMsg = $lastMsgStmt->fetch(PDO::FETCH_ASSOC);
                            
                            // Get unread count
                            $unreadWhereClause = "recipientId = ? AND senderId = ? AND isRead = 0";
                            if ($hasGroupIdColumn) {
                                $unreadWhereClause .= " AND groupId IS NULL";
                            }
                            $unreadStmt = $pdo->prepare("
                                SELECT COUNT(*) as unreadCount
                                FROM messages 
                                WHERE $unreadWhereClause
                            ");
                            $unreadStmt->execute([$currentUser['id'], $userId]);
                            $unread = $unreadStmt->fetch(PDO::FETCH_ASSOC);
                            
                            $conversations[] = [
                                'userId' => $userId,
                                'id' => $user['id'],
                                'name' => $user['name'],
                                'email' => $user['email'],
                                'avatarUrl' => $user['avatarUrl'],
                                'role' => $user['role'],
                                'lastMessage' => $lastMsg ? $lastMsg['content'] : null,
                                'lastMessageTime' => $lastMsg ? $lastMsg['createdAt'] : null,
                                'unreadCount' => (int)($unread['unreadCount'] ?? 0)
                            ];
                        }
                        
                        // Sort by lastMessageTime
                        usort($conversations, function($a, $b) {
                            $timeA = $a['lastMessageTime'] ?? '';
                            $timeB = $b['lastMessageTime'] ?? '';
                            return strcmp($timeB, $timeA);
                        });
                        
                        sendJSON($conversations);
                    } catch (Exception $e) {
                        error_log("Error fetching conversations: " . $e->getMessage());
                        error_log("Stack trace: " . $e->getTraceAsString());
                        sendJSON(['error' => 'Failed to load conversations'], 500);
                    }
                } else {
                    // Get messages with specific user
                    $limit = isset($_GET['limit']) ? (int)$_GET['limit'] : 50;
                    $offset = isset($_GET['offset']) ? (int)$_GET['offset'] : 0;
                    
                    $stmt = $pdo->prepare("
                        SELECT m.*, 
                               u.name as senderName, u.avatarUrl as senderAvatar,
                               ma.id as attachmentId, ma.fileName, ma.filePath, ma.fileSize, ma.mimeType
                        FROM messages m
                        INNER JOIN users u ON m.senderId = u.id
                        LEFT JOIN message_attachments ma ON m.id = ma.messageId
                        WHERE ((m.senderId = ? AND m.recipientId = ?) 
                           OR (m.senderId = ? AND m.recipientId = ?))
                           AND m.groupId IS NULL
                        ORDER BY m.createdAt DESC
                        LIMIT ? OFFSET ?
                    ");
                    $stmt->execute([$currentUser['id'], $otherUserId, $otherUserId, $currentUser['id'], $limit, $offset]);
                    $messages = $stmt->fetchAll(PDO::FETCH_ASSOC);
                    
                    // Mark messages as read
                    $updateStmt = $pdo->prepare("
                        UPDATE messages 
                        SET isRead = 1 
                        WHERE recipientId = ? AND senderId = ? AND isRead = 0 AND groupId IS NULL
                    ");
                    $updateStmt->execute([$currentUser['id'], $otherUserId]);
                    
                    sendJSON($messages);
                }
            } elseif ($method === 'POST' && ($endpoint === 'upload' || (isset($pathParts[1]) && $pathParts[1] === 'upload'))) {
                // Upload file attachment - require authentication
                // Clear any output buffer before handling file upload
                if (ob_get_level()) {
                    ob_clean();
                }
                
                // Remove Content-Type header for file uploads (let browser set multipart/form-data)
                header_remove('Content-Type');
                
                $currentUser = Auth::requireAuth($pdo);
                
                // Check for file upload error
                if (!isset($_FILES['file'])) {
                    if (ob_get_level()) {
                        ob_end_clean();
                    }
                    http_response_code(400);
                    header('Content-Type: application/json');
                    echo json_encode(['error' => 'No file uploaded']);
                    exit();
                }
                
                if ($_FILES['file']['error'] !== UPLOAD_ERR_OK) {
                    $errorMessages = [
                        UPLOAD_ERR_INI_SIZE => 'File exceeds upload_max_filesize',
                        UPLOAD_ERR_FORM_SIZE => 'File exceeds MAX_FILE_SIZE',
                        UPLOAD_ERR_PARTIAL => 'File was only partially uploaded',
                        UPLOAD_ERR_NO_FILE => 'No file was uploaded',
                        UPLOAD_ERR_NO_TMP_DIR => 'Missing temporary folder',
                        UPLOAD_ERR_CANT_WRITE => 'Failed to write file to disk',
                        UPLOAD_ERR_EXTENSION => 'File upload stopped by extension',
                    ];
                    $errorMsg = $errorMessages[$_FILES['file']['error']] ?? 'Unknown upload error';
                    if (ob_get_level()) {
                        ob_end_clean();
                    }
                    http_response_code(400);
                    header('Content-Type: application/json');
                    echo json_encode(['error' => 'File upload error: ' . $errorMsg]);
                    exit();
                }
                
                // Create uploads directory for chat files
                $uploadDir = __DIR__ . '/../uploads/chat/';
                if (!is_dir($uploadDir)) {
                    if (!mkdir($uploadDir, 0755, true)) {
                        if (ob_get_level()) {
                            ob_end_clean();
                        }
                        http_response_code(500);
                        header('Content-Type: application/json');
                        echo json_encode(['error' => 'Failed to create upload directory']);
                        exit();
                    }
                }
                
                // Generate secure filename
                $originalName = $_FILES['file']['name'];
                $extension = strtolower(pathinfo($originalName, PATHINFO_EXTENSION));
                $timestamp = time();
                $random = bin2hex(random_bytes(8));
                $secureFilename = $currentUser['id'] . '_' . $timestamp . '_' . $random . '.' . $extension;
                $targetPath = $uploadDir . $secureFilename;
                
                // Move uploaded file
                if (!move_uploaded_file($_FILES['file']['tmp_name'], $targetPath)) {
                    if (ob_get_level()) {
                        ob_end_clean();
                    }
                    http_response_code(500);
                    header('Content-Type: application/json');
                    echo json_encode(['error' => 'Failed to save uploaded file']);
                    exit();
                }
                
                // Get file info
                $fileSize = filesize($targetPath);
                $finfo = finfo_open(FILEINFO_MIME_TYPE);
                $mimeType = finfo_file($finfo, $targetPath);
                finfo_close($finfo);
                
                // Return relative path that can be accessed via web
                $webPath = '/uploads/chat/' . $secureFilename;
                
                // Clean output buffer and send response
                if (ob_get_level()) {
                    ob_end_clean();
                }
                http_response_code(200);
                header('Content-Type: application/json');
                echo json_encode([
                    'success' => true,
                    'fileName' => $originalName,
                    'filePath' => $webPath,
                    'fileSize' => $fileSize,
                    'mimeType' => $mimeType
                ]);
                exit();
            } elseif ($method === 'POST') {
                // Send message - require authentication
                $currentUser = Auth::requireAuth($pdo);
                
                $data = getRequestBody();
                $recipientId = $data['recipientId'] ?? '';
                $groupId = $data['groupId'] ?? '';
                $content = $data['content'] ?? '';
                $messageType = $data['messageType'] ?? 'text';
                $filePath = $data['filePath'] ?? '';
                $fileName = $data['fileName'] ?? '';
                $fileSize = $data['fileSize'] ?? 0;
                $mimeType = $data['mimeType'] ?? '';
                
                // Must have either recipientId or groupId
                if (empty($recipientId) && empty($groupId)) {
                    sendJSON(['error' => 'Recipient ID or Group ID is required'], 400);
                    break;
                }
                
                if (!empty($recipientId)) {
                    // Verify recipient exists
                    $recipientStmt = $pdo->prepare("SELECT id FROM users WHERE id = ?");
                    $recipientStmt->execute([$recipientId]);
                    if (!$recipientStmt->fetch()) {
                        sendJSON(['error' => 'Recipient not found'], 404);
                        break;
                    }
                } elseif (!empty($groupId)) {
                    // Verify user is member of group
                    $groupStmt = $pdo->prepare("SELECT id FROM group_members WHERE groupId = ? AND userId = ?");
                    $groupStmt->execute([$groupId, $currentUser['id']]);
                    if (!$groupStmt->fetch()) {
                        sendJSON(['error' => 'You are not a member of this group'], 403);
                        break;
                    }
                }
                
                $messageId = 'msg' . time() . '_' . bin2hex(random_bytes(8));
                
                // Insert message
                $stmt = $pdo->prepare("
                    INSERT INTO messages (id, senderId, recipientId, groupId, content, messageType, createdAt) 
                    VALUES (?, ?, ?, ?, ?, ?, NOW())
                ");
                $stmt->execute([$messageId, $currentUser['id'], $recipientId ?: null, $groupId ?: null, $content, $messageType]);
                
                // If file attachment provided, create attachment record
                if (!empty($filePath) && !empty($fileName)) {
                    $attachmentId = 'att' . time() . '_' . bin2hex(random_bytes(8));
                    $attachStmt = $pdo->prepare("
                        INSERT INTO message_attachments (id, messageId, fileName, filePath, fileSize, mimeType, createdAt)
                        VALUES (?, ?, ?, ?, ?, ?, NOW())
                    ");
                    $attachStmt->execute([$attachmentId, $messageId, $fileName, $filePath, $fileSize, $mimeType]);
                }
                
                // Get the created message with sender info
                $getStmt = $pdo->prepare("
                    SELECT m.*, 
                           u.name as senderName, u.avatarUrl as senderAvatar,
                           ma.id as attachmentId, ma.fileName, ma.filePath, ma.fileSize, ma.mimeType
                    FROM messages m
                    INNER JOIN users u ON m.senderId = u.id
                    LEFT JOIN message_attachments ma ON m.id = ma.messageId
                    WHERE m.id = ?
                ");
                $getStmt->execute([$messageId]);
                $message = $getStmt->fetch(PDO::FETCH_ASSOC);
                
                sendJSON($message);
            break;
            
        case 'groups':
            if ($method === 'GET') {
                // Get groups - require authentication
                $currentUser = Auth::requireAuth($pdo);
                
                if (isset($pathParts[1]) && $pathParts[1] !== '') {
                    // Get specific group details
                    $groupId = $pathParts[1];
                    $stmt = $pdo->prepare("
                        SELECT g.*, 
                               (SELECT COUNT(*) FROM group_members WHERE groupId = g.id) as memberCount
                        FROM chat_groups g
                        INNER JOIN group_members gm ON g.id = gm.groupId
                        WHERE g.id = ? AND gm.userId = ?
                    ");
                    $stmt->execute([$groupId, $currentUser['id']]);
                    $group = $stmt->fetch(PDO::FETCH_ASSOC);
                    
                    if ($group) {
                        // Get group members
                        $membersStmt = $pdo->prepare("
                            SELECT u.id, u.name, u.email, u.avatarUrl, u.role, gm.role as memberRole, gm.joinedAt
                            FROM group_members gm
                            INNER JOIN users u ON gm.userId = u.id
                            WHERE gm.groupId = ?
                            ORDER BY gm.joinedAt ASC
                        ");
                        $membersStmt->execute([$groupId]);
                        $group['members'] = $membersStmt->fetchAll(PDO::FETCH_ASSOC);
                    }
                    
                    sendJSON($group ?: ['error' => 'Group not found'], $group ? 200 : 404);
                } else {
                    // Get all groups user is member of
                    $stmt = $pdo->prepare("
                        SELECT g.*, 
                               (SELECT COUNT(*) FROM group_members WHERE groupId = g.id) as memberCount,
                               (SELECT content FROM messages m 
                                WHERE m.groupId = g.id 
                                ORDER BY m.createdAt DESC LIMIT 1) as lastMessage,
                               (SELECT createdAt FROM messages m 
                                WHERE m.groupId = g.id 
                                ORDER BY m.createdAt DESC LIMIT 1) as lastMessageTime
                        FROM chat_groups g
                        INNER JOIN group_members gm ON g.id = gm.groupId
                        WHERE gm.userId = ?
                        ORDER BY lastMessageTime DESC, g.createdAt DESC
                    ");
                    $stmt->execute([$currentUser['id']]);
                    $groups = $stmt->fetchAll(PDO::FETCH_ASSOC);
                    sendJSON($groups);
                }
            } elseif ($method === 'POST') {
                // Create group OR add member - require authentication
                $currentUser = Auth::requireAuth($pdo);
                
                // Check if this is an add-member request
                if ($endpoint === 'add-member') {
                    // Add member to group
                    $data = getRequestBody();
                    $groupId = $data['groupId'] ?? '';
                    $userId = $data['userId'] ?? '';
                    
                    if (empty($groupId) || empty($userId)) {
                        sendJSON(['error' => 'Group ID and User ID are required'], 400);
                        break;
                    }
                    
                    // Check if user is admin or member of group
                    $checkStmt = $pdo->prepare("
                        SELECT role FROM group_members 
                        WHERE groupId = ? AND userId = ?
                    ");
                    $checkStmt->execute([$groupId, $currentUser['id']]);
                    $member = $checkStmt->fetch();
                    
                    if (!$member) {
                        sendJSON(['error' => 'You are not a member of this group'], 403);
                        break;
                    }
                    
                    // Check if user is already a member
                    $existingStmt = $pdo->prepare("
                        SELECT id FROM group_members 
                        WHERE groupId = ? AND userId = ?
                    ");
                    $existingStmt->execute([$groupId, $userId]);
                    if ($existingStmt->fetch()) {
                        sendJSON(['error' => 'User is already a member'], 400);
                        break;
                    }
                    
                    // Add member
                    $memberId = 'gm' . time() . '_' . bin2hex(random_bytes(8));
                    $memberStmt = $pdo->prepare("
                        INSERT INTO group_members (id, groupId, userId, role, joinedAt)
                        VALUES (?, ?, ?, 'member', NOW())
                    ");
                    $memberStmt->execute([$memberId, $groupId, $userId]);
                    
                    sendJSON(['success' => true]);
                } else {
                    // Create group
                    $data = getRequestBody();
                    $name = $data['name'] ?? '';
                    $description = $data['description'] ?? '';
                    $memberIds = $data['memberIds'] ?? [];
                    
                    if (empty($name)) {
                        sendJSON(['error' => 'Group name is required'], 400);
                        break;
                    }
                    
                    $groupId = 'grp' . time() . '_' . bin2hex(random_bytes(8));
                    
                    // Create group
                    $stmt = $pdo->prepare("
                        INSERT INTO chat_groups (id, name, description, createdBy, createdAt) 
                        VALUES (?, ?, ?, ?, NOW())
                    ");
                    $stmt->execute([$groupId, $name, $description, $currentUser['id']]);
                    
                    // Add creator as admin
                    $memberId = 'gm' . time() . '_' . bin2hex(random_bytes(8));
                    $memberStmt = $pdo->prepare("
                        INSERT INTO group_members (id, groupId, userId, role, joinedAt)
                        VALUES (?, ?, ?, ?, NOW())
                    ");
                    $memberStmt->execute([$memberId, $groupId, $currentUser['id'], 'admin']);
                    
                    // Add other members
                    foreach ($memberIds as $userId) {
                        if ($userId !== $currentUser['id']) {
                            $memberId = 'gm' . time() . '_' . bin2hex(random_bytes(8));
                            $memberStmt->execute([$memberId, $groupId, $userId, 'member']);
                        }
                    }
                    
                    // Get created group
                    $getStmt = $pdo->prepare("
                        SELECT g.*, 
                               (SELECT COUNT(*) FROM group_members WHERE groupId = g.id) as memberCount
                        FROM chat_groups g
                        WHERE g.id = ?
                    ");
                    $getStmt->execute([$groupId]);
                    $group = $getStmt->fetch(PDO::FETCH_ASSOC);
                    
                    sendJSON($group);
                }
            break;

        case 'audit':
            if ($method === 'GET') {
                // Require Admin or Auditor role
                $currentUser = Auth::requireRole($pdo, ['Admin', 'Auditor']);
                
                // Get query parameters
                $actionType = $_GET['actionType'] ?? null;
                $entityType = $_GET['entityType'] ?? 'user';
                $entityId = $_GET['entityId'] ?? null;
                $performedBy = $_GET['performedBy'] ?? null;
                $targetUserId = $_GET['targetUserId'] ?? null;
                $startDate = $_GET['startDate'] ?? null;
                $endDate = $_GET['endDate'] ?? null;
                $limit = isset($_GET['limit']) ? (int)$_GET['limit'] : 100;
                $offset = isset($_GET['offset']) ? (int)$_GET['offset'] : 0;
                
                // Build query
                $query = "SELECT * FROM audit_log WHERE 1=1";
                $params = [];
                
                if ($actionType) {
                    $query .= " AND actionType = ?";
                    $params[] = $actionType;
                }
                
                if ($entityType) {
                    $query .= " AND entityType = ?";
                    $params[] = $entityType;
                }
                
                if ($entityId) {
                    $query .= " AND entityId = ?";
                    $params[] = $entityId;
                }
                
                if ($performedBy) {
                    $query .= " AND performedBy = ?";
                    $params[] = $performedBy;
                }
                
                if ($targetUserId) {
                    $query .= " AND targetUserId = ?";
                    $params[] = $targetUserId;
                }
                
                if ($startDate) {
                    $query .= " AND createdAt >= ?";
                    $params[] = $startDate;
                }
                
                if ($endDate) {
                    $query .= " AND createdAt <= ?";
                    $params[] = $endDate;
                }
                
                $query .= " ORDER BY createdAt DESC LIMIT ? OFFSET ?";
                $params[] = $limit;
                $params[] = $offset;
                
                $stmt = $pdo->prepare($query);
                $stmt->execute($params);
                $logs = $stmt->fetchAll();
                
                // Parse JSON changes
                foreach ($logs as &$log) {
                    if ($log['changes']) {
                        $log['changes'] = json_decode($log['changes'], true);
                    }
                }
                
                // Get total count for pagination
                $countQuery = str_replace("SELECT *", "SELECT COUNT(*) as total", $query);
                $countQuery = preg_replace('/LIMIT \? OFFSET \?$/', '', $countQuery);
                $countParams = array_slice($params, 0, -2);
                $countStmt = $pdo->prepare($countQuery);
                $countStmt->execute($countParams);
                $total = $countStmt->fetch()['total'];
                
                sendJSON([
                    'logs' => $logs,
                    'total' => (int)$total,
                    'limit' => $limit,
                    'offset' => $offset
                ]);
            }
            break;

        case 'email':
            // Require authentication
            $currentUser = Auth::requireAuth($pdo);
            
            if ($method === 'POST' && $endpoint === 'leave-letter') {
                $data = getRequestBody();
                
                $to = $data['to'] ?? '';
                $subject = $data['subject'] ?? '';
                $letter = $data['letter'] ?? '';
                $employeeName = $data['employeeName'] ?? '';
                $employeeId = $data['employeeId'] ?? '';
                $designation = $data['designation'] ?? '';
                
                // Validate required fields
                if (empty($to) || empty($subject) || empty($letter) || empty($employeeName)) {
                    sendJSON(['success' => false, 'error' => 'Missing required fields: to, subject, letter, and employeeName are required'], 400);
                    break;
                }
                
                // Validate email format
                if (!Validators::validateEmail($to)) {
                    sendJSON(['success' => false, 'error' => 'Invalid recipient email format'], 400);
                    break;
                }
                
                // Send leave letter email
                try {
                    $emailSent = sendLeaveLetterEmail($to, $subject, $letter, $employeeName, $employeeId, $designation);
                    
                    if ($emailSent) {
                        sendJSON(['success' => true, 'message' => 'Leave letter sent successfully']);
                    } else {
                        sendJSON(['success' => false, 'error' => 'Failed to send email. Please check email configuration.'], 500);
                    }
                } catch (Exception $e) {
                    error_log("Error sending leave letter email: " . $e->getMessage());
                    sendJSON(['success' => false, 'error' => 'An error occurred while sending the email'], 500);
                }
            } else {
                sendJSON(['error' => 'Email endpoint not found'], 404);
            }
            break;
            
        case 'user-status':
            // User status management - require authentication
            $currentUser = Auth::requireAuth($pdo);
            
            if ($method === 'GET') {
                // Get user status(es)
                $userId = $_GET['userId'] ?? $currentUser['id'];
                
                $stmt = $pdo->prepare("
                    SELECT us.*, u.name, u.email, u.avatarUrl
                    FROM user_status us
                    INNER JOIN users u ON us.userId = u.id
                    WHERE us.userId = ?
                ");
                $stmt->execute([$userId]);
                $status = $stmt->fetch(PDO::FETCH_ASSOC);
                
                if (!$status) {
                    // Create default offline status
                    $insertStmt = $pdo->prepare("
                        INSERT INTO user_status (userId, status, lastSeen) 
                        VALUES (?, 'offline', NOW())
                    ");
                    $insertStmt->execute([$userId]);
                    
                    $stmt->execute([$userId]);
                    $status = $stmt->fetch(PDO::FETCH_ASSOC);
                }
                
                sendJSON($status);
            } elseif ($method === 'POST') {
                // Update user status (heartbeat or manual status change)
                $data = getRequestBody();
                $status = $data['status'] ?? 'online';
                $statusMessage = $data['statusMessage'] ?? null;
                
                // Validate status
                $validStatuses = ['online', 'offline', 'away', 'out_of_office'];
                if (!in_array($status, $validStatuses)) {
                    sendJSON(['error' => 'Invalid status'], 400);
                    break;
                }
                
                // Update or insert status
                $stmt = $pdo->prepare("
                    INSERT INTO user_status (userId, status, statusMessage, lastSeen) 
                    VALUES (?, ?, ?, NOW())
                    ON DUPLICATE KEY UPDATE 
                        status = VALUES(status),
                        statusMessage = VALUES(statusMessage),
                        lastSeen = NOW()
                ");
                $stmt->execute([$currentUser['id'], $status, $statusMessage]);
                
                // Get updated status
                $getStmt = $pdo->prepare("
                    SELECT us.*, u.name, u.email, u.avatarUrl
                    FROM user_status us
                    INNER JOIN users u ON us.userId = u.id
                    WHERE us.userId = ?
                ");
                $getStmt->execute([$currentUser['id']]);
                $updatedStatus = $getStmt->fetch(PDO::FETCH_ASSOC);
                
                sendJSON($updatedStatus);
            } elseif ($method === 'GET' && isset($pathParts[1]) && $pathParts[1] === 'all') {
                // Get all online users
                $stmt = $pdo->prepare("
                    SELECT us.*, u.name, u.email, u.avatarUrl, u.role
                    FROM user_status us
                    INNER JOIN users u ON us.userId = u.id
                    WHERE us.status = 'online' 
                    AND u.status = 'active'
                    AND u.deletedAt IS NULL
                    ORDER BY us.lastSeen DESC
                ");
                $stmt->execute();
                $onlineUsers = $stmt->fetchAll(PDO::FETCH_ASSOC);
                sendJSON($onlineUsers);
            }
            break;
            
        default:
            sendJSON(['error' => 'Endpoint not found'], 404);
    }
} catch (PDOException $e) {
    // Clean any output buffer
    if (ob_get_level()) {
        ob_end_clean();
    }
    error_log("Database error: " . $e->getMessage());
    error_log("Stack trace: " . $e->getTraceAsString());
    error_log("File: " . $e->getFile() . " Line: " . $e->getLine());
    // Don't expose database error details to client
    http_response_code(500);
    header('Content-Type: application/json');
    echo json_encode([
        'error' => 'An error occurred. Please try again later.'
    ]);
    exit();
} catch (Throwable $e) {
    // Catch all errors including fatal errors
    // Clean any output buffer
    if (ob_get_level()) {
        ob_end_clean();
    }
    error_log("Fatal error: " . $e->getMessage());
    error_log("Stack trace: " . $e->getTraceAsString());
    error_log("File: " . $e->getFile() . " Line: " . $e->getLine());
    error_log("Error type: " . get_class($e));
    // Don't expose error details to client
    http_response_code(500);
    header('Content-Type: application/json');
    echo json_encode([
        'error' => 'An error occurred. Please try again later.'
    ]);
    exit();
} catch (Exception $e) {
    // Clean any output buffer
    if (ob_get_level()) {
        ob_end_clean();
    }
    error_log("Error: " . $e->getMessage());
    error_log("Stack trace: " . $e->getTraceAsString());
    error_log("File: " . $e->getFile() . " Line: " . $e->getLine());
    // Don't expose error details to client
    http_response_code(500);
    header('Content-Type: application/json');
    echo json_encode([
        'error' => 'An error occurred. Please try again later.'
    ]);
    exit();
}

