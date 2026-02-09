<?php
/**
 * Security Improvements
 * Rate Limiting and Enhanced Security Functions
 */

class Security {
    private static $rateLimitStore = [];
    
    /**
     * Rate limiting per IP address
     * @param string $key Unique identifier (IP, user ID, etc.)
     * @param int $maxAttempts Maximum attempts allowed
     * @param int $windowSeconds Time window in seconds
     * @return bool True if allowed, false if rate limited
     */
    public static function checkRateLimit($key, $maxAttempts = 5, $windowSeconds = 900) {
        $now = time();
        $windowStart = $now - $windowSeconds;
        
        // Get or initialize attempts array
        if (!isset(self::$rateLimitStore[$key])) {
            self::$rateLimitStore[$key] = [];
        }
        
        // Remove old attempts outside the window
        self::$rateLimitStore[$key] = array_filter(
            self::$rateLimitStore[$key],
            function($timestamp) use ($windowStart) {
                return $timestamp > $windowStart;
            }
        );
        
        // Check if limit exceeded
        if (count(self::$rateLimitStore[$key]) >= $maxAttempts) {
            return false;
        }
        
        // Record this attempt
        self::$rateLimitStore[$key][] = $now;
        return true;
    }
    
    /**
     * Get remaining attempts
     */
    public static function getRemainingAttempts($key, $maxAttempts = 5, $windowSeconds = 900) {
        $now = time();
        $windowStart = $now - $windowSeconds;
        
        if (!isset(self::$rateLimitStore[$key])) {
            return $maxAttempts;
        }
        
        self::$rateLimitStore[$key] = array_filter(
            self::$rateLimitStore[$key],
            function($timestamp) use ($windowStart) {
                return $timestamp > $windowStart;
            }
        );
        
        return max(0, $maxAttempts - count(self::$rateLimitStore[$key]));
    }
    
    /**
     * Validate CORS origin
     * @param string $origin Request origin
     * @return bool True if allowed
     */
    public static function isAllowedOrigin($origin) {
        $allowedOrigins = [
            'https://flowqet.crafttori.com',
            'https://www.flowqet.crafttori.com',
            'http://localhost:5173', // Development
            'http://localhost:3000', // Development
        ];
        
        // Add environment variable support
        $envOrigins = getenv('ALLOWED_ORIGINS');
        if ($envOrigins) {
            $allowedOrigins = array_merge($allowedOrigins, explode(',', $envOrigins));
        }
        
        return in_array($origin, $allowedOrigins);
    }
    
    /**
     * Set secure CORS headers
     */
    public static function setCORSHeaders($origin = null) {
        if (!$origin) {
            $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
        }
        
        if (self::isAllowedOrigin($origin)) {
            header("Access-Control-Allow-Origin: $origin");
        } else {
            // Default to first allowed origin or deny
            $defaultOrigin = getenv('ALLOWED_ORIGINS') 
                ? explode(',', getenv('ALLOWED_ORIGINS'))[0]
                : 'https://flowqet.crafttori.com';
            header("Access-Control-Allow-Origin: $defaultOrigin");
        }
        
        header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
        header('Access-Control-Allow-Credentials: true');
        header('Access-Control-Max-Age: 86400'); // 24 hours
    }
    
    /**
     * Generate CSRF token
     */
    public static function generateCSRFToken() {
        if (session_status() === PHP_SESSION_NONE) {
            session_start();
        }
        $token = bin2hex(random_bytes(32));
        $_SESSION['csrf_token'] = $token;
        $_SESSION['csrf_token_time'] = time();
        return $token;
    }
    
    /**
     * Verify CSRF token
     */
    public static function verifyCSRFToken($token) {
        if (session_status() === PHP_SESSION_NONE) {
            session_start();
        }
        
        if (!isset($_SESSION['csrf_token']) || !isset($_SESSION['csrf_token_time'])) {
            return false;
        }
        
        // Token expires after 1 hour
        if (time() - $_SESSION['csrf_token_time'] > 3600) {
            unset($_SESSION['csrf_token']);
            unset($_SESSION['csrf_token_time']);
            return false;
        }
        
        return hash_equals($_SESSION['csrf_token'], $token);
    }
    
    /**
     * Sanitize output for XSS prevention
     */
    public static function sanitizeOutput($data) {
        if (is_array($data)) {
            return array_map([self::class, 'sanitizeOutput'], $data);
        }
        return htmlspecialchars($data, ENT_QUOTES, 'UTF-8');
    }
    
    /**
     * Validate file upload
     */
    public static function validateFileUpload($file, $allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'application/pdf']) {
        $maxSize = 10 * 1024 * 1024; // 10MB
        
        if (!isset($file['tmp_name']) || !is_uploaded_file($file['tmp_name'])) {
            return ['valid' => false, 'error' => 'Invalid file upload'];
        }
        
        if ($file['size'] > $maxSize) {
            return ['valid' => false, 'error' => 'File size exceeds 10MB limit'];
        }
        
        $finfo = finfo_open(FILEINFO_MIME_TYPE);
        $mimeType = finfo_file($finfo, $file['tmp_name']);
        finfo_close($finfo);
        
        if (!in_array($mimeType, $allowedTypes)) {
            return ['valid' => false, 'error' => 'File type not allowed'];
        }
        
        return ['valid' => true];
    }
}

