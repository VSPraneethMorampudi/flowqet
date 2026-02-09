<?php
/**
 * Input Validation and Sanitization
 * Prevents SQL injection, XSS, and validates data formats
 */

class Validators {
    /**
     * Validate email format
     */
    public static function validateEmail($email) {
        if (empty($email)) {
            return false;
        }
        return filter_var($email, FILTER_VALIDATE_EMAIL) !== false;
    }
    
    /**
     * Validate password strength
     * Minimum 8 characters, at least one letter and one number
     */
    public static function validatePassword($password) {
        if (empty($password) || strlen($password) < 8) {
            return false;
        }
        return preg_match('/[A-Za-z]/', $password) && preg_match('/[0-9]/', $password);
    }
    
    /**
     * Sanitize string input - prevents XSS
     */
    public static function sanitizeString($input) {
        if ($input === null) {
            return null;
        }
        return htmlspecialchars(strip_tags(trim($input)), ENT_QUOTES, 'UTF-8');
    }
    
    /**
     * Validate role
     */
    public static function validateRole($role) {
        $allowedRoles = ['Admin', 'Auditor', 'Manager', 'TeamLead', 'Member'];
        return in_array($role, $allowedRoles);
    }
    
    /**
     * Validate user status
     */
    public static function validateStatus($status) {
        $allowedStatuses = ['active', 'pending', 'suspended'];
        return in_array($status, $allowedStatuses);
    }
    
    /**
     * Validate ticket status
     */
    public static function validateTicketStatus($status) {
        $allowedStatuses = ['Backlog', 'In Progress', 'In Review', 'Blocked', 'Done'];
        return in_array($status, $allowedStatuses);
    }
    
    /**
     * Validate ticket priority
     */
    public static function validateTicketPriority($priority) {
        $allowedPriorities = ['Low', 'Medium', 'High', 'Critical'];
        return in_array($priority, $allowedPriorities);
    }
    
    /**
     * Validate ticket type
     */
    public static function validateTicketType($type) {
        $allowedTypes = ['Task', 'Bug', 'Story'];
        return in_array($type, $allowedTypes);
    }
    
    /**
     * Validate ID format (alphanumeric with optional prefix)
     */
    public static function validateId($id) {
        if (empty($id)) {
            return false;
        }
        return preg_match('/^[a-zA-Z0-9_-]+$/', $id);
    }
    
    /**
     * Validate phone number (basic validation)
     */
    public static function validatePhoneNumber($phone) {
        if (empty($phone)) {
            return true; // Optional field
        }
        // Remove common formatting characters
        $cleaned = preg_replace('/[\s\-\(\)]/', '', $phone);
        // Check if it's numeric and reasonable length
        return ctype_digit($cleaned) && strlen($cleaned) >= 10 && strlen($cleaned) <= 15;
    }
    
    /**
     * Sanitize and validate array of strings
     */
    public static function sanitizeStringArray($array) {
        if (!is_array($array)) {
            return [];
        }
        return array_map([self::class, 'sanitizeString'], $array);
    }
    
    /**
     * Validate required fields in data array
     */
    public static function validateRequired($data, $requiredFields) {
        $missing = [];
        foreach ($requiredFields as $field) {
            if (!isset($data[$field]) || empty($data[$field])) {
                $missing[] = $field;
            }
        }
        return $missing;
    }
    
    /**
     * Validate uploaded image file
     * Returns array with 'valid' => bool and 'error' => string if invalid
     */
    public static function validateImageFile($file) {
        // Check if file was uploaded
        if (!isset($file) || $file['error'] !== UPLOAD_ERR_OK) {
            return ['valid' => false, 'error' => 'File upload failed'];
        }
        
        // Check file size (max 5MB)
        $maxSize = 5 * 1024 * 1024; // 5MB in bytes
        if ($file['size'] > $maxSize) {
            return ['valid' => false, 'error' => 'File size exceeds 5MB limit'];
        }
        
        // Check file type
        $allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
        $finfo = finfo_open(FILEINFO_MIME_TYPE);
        $mimeType = finfo_file($finfo, $file['tmp_name']);
        finfo_close($finfo);
        
        if (!in_array($mimeType, $allowedTypes)) {
            return ['valid' => false, 'error' => 'Invalid file type. Only JPEG, PNG, GIF, and WebP images are allowed'];
        }
        
        // Additional validation: check if it's actually an image
        $imageInfo = @getimagesize($file['tmp_name']);
        if ($imageInfo === false) {
            return ['valid' => false, 'error' => 'File is not a valid image'];
        }
        
        return ['valid' => true];
    }
    
    /**
     * Generate secure filename for uploaded file
     */
    public static function generateSecureFilename($userId, $originalName) {
        $extension = strtolower(pathinfo($originalName, PATHINFO_EXTENSION));
        $allowedExtensions = ['jpg', 'jpeg', 'png', 'gif', 'webp'];
        
        // Ensure extension is safe
        if (!in_array($extension, $allowedExtensions)) {
            $extension = 'jpg'; // Default to jpg if extension is invalid
        }
        
        // Generate unique filename: userId_timestamp_random.extension
        $timestamp = time();
        $random = bin2hex(random_bytes(8));
        return $userId . '_' . $timestamp . '_' . $random . '.' . $extension;
    }
}
?>

