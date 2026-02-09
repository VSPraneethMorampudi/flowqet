<?php
/**
 * Audit Logger
 * Logs all user management and system actions for audit trail
 */

class AuditLogger {
    /**
     * Log an audit event
     * @param PDO $pdo Database connection
     * @param string $actionType Type of action (user_created, user_deleted, etc.)
     * @param string $entityType Type of entity (user, project, ticket, etc.)
     * @param string $entityId ID of the entity
     * @param string $performedBy User ID who performed the action
     * @param array $data Additional data (targetUserId, changes, reason, etc.)
     * @return bool Success status
     */
    public static function log($pdo, $actionType, $entityType, $entityId, $performedBy, $data = []) {
        try {
            // Get performer info
            $performerStmt = $pdo->prepare("SELECT name, email FROM users WHERE id = ?");
            $performerStmt->execute([$performedBy]);
            $performer = $performerStmt->fetch();
            $performedByName = $performer ? $performer['name'] : 'Unknown';
            
            // Get target user info if provided
            $targetUserId = $data['targetUserId'] ?? $entityId;
            $targetUserName = null;
            $targetUserEmail = null;
            
            if ($targetUserId && $entityType === 'user') {
                $targetStmt = $pdo->prepare("SELECT name, email FROM users WHERE id = ?");
                $targetStmt->execute([$targetUserId]);
                $target = $targetStmt->fetch();
                if ($target) {
                    $targetUserName = $target['name'];
                    $targetUserEmail = $target['email'];
                }
            }
            
            // Prepare changes JSON
            $changes = isset($data['changes']) ? json_encode($data['changes']) : null;
            
            // Get IP address and user agent
            $ipAddress = $_SERVER['REMOTE_ADDR'] ?? null;
            $userAgent = $_SERVER['HTTP_USER_AGENT'] ?? null;
            
            // Generate audit log ID
            $auditId = uniqid('audit_');
            
            // Insert audit log
            $stmt = $pdo->prepare("
                INSERT INTO audit_log (
                    id, actionType, entityType, entityId, performedBy, performedByName,
                    targetUserId, targetUserName, targetUserEmail, changes, reason,
                    ipAddress, userAgent
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ");
            
            $stmt->execute([
                $auditId,
                $actionType,
                $entityType,
                $entityId,
                $performedBy,
                $performedByName,
                $targetUserId,
                $targetUserName,
                $targetUserEmail,
                $changes,
                $data['reason'] ?? null,
                $ipAddress,
                $userAgent
            ]);
            
            return true;
        } catch (PDOException $e) {
            error_log("Audit logging failed: " . $e->getMessage());
            // Don't fail the main operation if audit logging fails
            return false;
        }
    }
    
    /**
     * Log user creation
     */
    public static function logUserCreated($pdo, $userId, $performedBy, $userData = []) {
        return self::log($pdo, 'user_created', 'user', $userId, $performedBy, [
            'targetUserId' => $userId,
            'changes' => $userData
        ]);
    }
    
    /**
     * Log user update
     */
    public static function logUserUpdated($pdo, $userId, $performedBy, $oldData, $newData) {
        // Calculate changes
        $changes = [];
        foreach ($newData as $key => $value) {
            if (isset($oldData[$key]) && $oldData[$key] != $value) {
                $changes[$key] = [
                    'old' => $oldData[$key],
                    'new' => $value
                ];
            }
        }
        
        return self::log($pdo, 'user_updated', 'user', $userId, $performedBy, [
            'targetUserId' => $userId,
            'changes' => $changes
        ]);
    }
    
    /**
     * Log user deletion (soft delete - deactivation)
     */
    public static function logUserDeleted($pdo, $userId, $performedBy, $reason = null) {
        // Get user data before deletion for audit
        $userStmt = $pdo->prepare("SELECT * FROM users WHERE id = ?");
        $userStmt->execute([$userId]);
        $userData = $userStmt->fetch();
        
        return self::log($pdo, 'user_deleted', 'user', $userId, $performedBy, [
            'targetUserId' => $userId,
            'changes' => $userData ? [
                'name' => $userData['name'],
                'email' => $userData['email'],
                'role' => $userData['role'],
                'status' => $userData['status']
            ] : null,
            'reason' => $reason
        ]);
    }
    
    /**
     * Log user deactivation
     */
    public static function logUserDeactivated($pdo, $userId, $performedBy, $reason = null) {
        return self::log($pdo, 'user_deactivated', 'user', $userId, $performedBy, [
            'targetUserId' => $userId,
            'reason' => $reason
        ]);
    }
    
    /**
     * Log user reactivation
     */
    public static function logUserReactivated($pdo, $userId, $performedBy) {
        return self::log($pdo, 'user_reactivated', 'user', $userId, $performedBy, [
            'targetUserId' => $userId
        ]);
    }
    
    /**
     * Log user suspension
     */
    public static function logUserSuspended($pdo, $userId, $performedBy, $reason = null) {
        return self::log($pdo, 'user_suspended', 'user', $userId, $performedBy, [
            'targetUserId' => $userId,
            'reason' => $reason
        ]);
    }
    
    /**
     * Log user approval
     */
    public static function logUserApproved($pdo, $userId, $performedBy) {
        return self::log($pdo, 'user_approved', 'user', $userId, $performedBy, [
            'targetUserId' => $userId
        ]);
    }
}

