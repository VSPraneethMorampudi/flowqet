<?php
/**
 * JWT Authentication System
 * Simple JWT implementation for token-based authentication
 */

class Auth {
    // Secret key - should be in environment variable in production
    private static $secretKey = null;
    private static $algorithm = 'HS256';
    
    /**
     * Get secret key from environment or use default
     */
    private static function getSecretKey() {
        if (self::$secretKey === null) {
            // Try to get from environment variable
            $envFile = __DIR__ . '/.env';
            if (file_exists($envFile)) {
                $lines = file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
                foreach ($lines as $line) {
                    if (strpos(trim($line), '#') === 0) continue;
                    if (strpos($line, 'JWT_SECRET=') === 0) {
                        self::$secretKey = trim(substr($line, 11));
                        break;
                    }
                }
            }
            // Fallback to default (CHANGE THIS IN PRODUCTION!)
            if (self::$secretKey === null) {
                self::$secretKey = 'flowqet-secret-key-change-in-production-' . date('Y');
            }
        }
        return self::$secretKey;
    }
    
    /**
     * Base64 URL encode
     */
    private static function base64UrlEncode($data) {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }
    
    /**
     * Base64 URL decode
     */
    private static function base64UrlDecode($data) {
        return base64_decode(strtr($data, '-_', '+/'));
    }
    
    /**
     * Generate JWT token
     */
    public static function generateToken($userId, $role, $email) {
        $issuedAt = time();
        $expirationTime = $issuedAt + (60 * 60 * 24); // 24 hours
        
        $header = [
            'typ' => 'JWT',
            'alg' => self::$algorithm
        ];
        
        $payload = [
            'iat' => $issuedAt,
            'exp' => $expirationTime,
            'userId' => $userId,
            'role' => $role,
            'email' => $email
        ];
        
        $base64Header = self::base64UrlEncode(json_encode($header));
        $base64Payload = self::base64UrlEncode(json_encode($payload));
        
        $signature = hash_hmac('sha256', $base64Header . '.' . $base64Payload, self::getSecretKey(), true);
        $base64Signature = self::base64UrlEncode($signature);
        
        return $base64Header . '.' . $base64Payload . '.' . $base64Signature;
    }
    
    /**
     * Verify and decode JWT token
     */
    public static function verifyToken($token) {
        try {
            $parts = explode('.', $token);
            if (count($parts) !== 3) {
                return null;
            }
            
            list($base64Header, $base64Payload, $base64Signature) = $parts;
            
            // Verify signature
            $signature = self::base64UrlDecode($base64Signature);
            $expectedSignature = hash_hmac('sha256', $base64Header . '.' . $base64Payload, self::getSecretKey(), true);
            
            if (!hash_equals($signature, $expectedSignature)) {
                return null; // Invalid signature
            }
            
            // Decode payload
            $payload = json_decode(self::base64UrlDecode($base64Payload), true);
            
            // Check expiration
            if (isset($payload['exp']) && $payload['exp'] < time()) {
                return null; // Token expired
            }
            
            return $payload;
        } catch (Exception $e) {
            error_log("JWT verification error: " . $e->getMessage());
            return null;
        }
    }
    
    /**
     * Get current authenticated user from token
     */
    public static function getCurrentUser($pdo) {
        $authHeader = '';
        $methodUsed = '';
        
        // Try multiple methods to get Authorization header (works on different server configs)
        // Method 1: Try getallheaders() if available (works on Apache with mod_php)
        if (function_exists('getallheaders')) {
            $headers = getallheaders();
            $authHeader = $headers['Authorization'] ?? $headers['authorization'] ?? '';
            if (!empty($authHeader)) {
                $methodUsed = 'getallheaders';
            }
        }
        
        // Method 2: Try $_SERVER['HTTP_AUTHORIZATION'] (works on most servers, set by .htaccess)
        if (empty($authHeader)) {
            $authHeader = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
            if (!empty($authHeader)) {
                $methodUsed = 'HTTP_AUTHORIZATION';
            }
        }
        
        // Method 3: Try $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] (works on some FastCGI setups)
        if (empty($authHeader)) {
            $authHeader = $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
            if (!empty($authHeader)) {
                $methodUsed = 'REDIRECT_HTTP_AUTHORIZATION';
            }
        }
        
        // Method 4: Try to get from apache_request_headers() if available
        if (empty($authHeader) && function_exists('apache_request_headers')) {
            $headers = apache_request_headers();
            $authHeader = $headers['Authorization'] ?? $headers['authorization'] ?? '';
            if (!empty($authHeader)) {
                $methodUsed = 'apache_request_headers';
            }
        }
        
        // Method 5: Manual extraction from $_SERVER (for some hosting providers)
        if (empty($authHeader)) {
            foreach ($_SERVER as $key => $value) {
                $upperKey = strtoupper($key);
                if ($upperKey === 'HTTP_AUTHORIZATION' || $upperKey === 'REDIRECT_HTTP_AUTHORIZATION') {
                    $authHeader = $value;
                    $methodUsed = $key;
                    break;
                }
            }
        }
        
        // Log for debugging (remove in production or make conditional)
        if (empty($authHeader)) {
            error_log("Auth: No Authorization header found. Available methods: getallheaders=" . (function_exists('getallheaders') ? 'yes' : 'no') . ", HTTP_AUTHORIZATION=" . (isset($_SERVER['HTTP_AUTHORIZATION']) ? 'set' : 'not set'));
        } else {
            error_log("Auth: Authorization header found via method: " . $methodUsed);
        }
        
        // Extract Bearer token
        if (!empty($authHeader) && preg_match('/Bearer\s+(.*)$/i', $authHeader, $matches)) {
            $token = trim($matches[1]);
            
            if (empty($token)) {
                error_log("Auth: Token is empty after extraction");
                return null;
            }
            
            error_log("Auth: Token extracted successfully, length: " . strlen($token));
            
            $decoded = self::verifyToken($token);
            
            if ($decoded && isset($decoded['userId'])) {
                // Get user from database - only essential fields, no PIN status
                $stmt = $pdo->prepare("SELECT id, name, email, role, status, designation, avatarUrl, teamId FROM users WHERE id = ?");
                $stmt->execute([$decoded['userId']]);
                $user = $stmt->fetch();
                
                if ($user && $user['status'] === 'active') {
                    return $user;
                }
            }
        }
        
        return null;
    }
    
    /**
     * Require authentication - returns user or sends 401 error
     * SECURITY: This MUST be called before any data is returned
     */
    public static function requireAuth($pdo) {
        // Clear any previous output
        if (ob_get_level()) {
            ob_clean();
        }
        
        $user = self::getCurrentUser($pdo);
        if (!$user || !isset($user['id']) || empty($user['id'])) {
            // No valid user found - reject request
            http_response_code(401);
            header('Content-Type: application/json');
            // Clear any output buffer before sending error
            if (ob_get_level()) {
                ob_end_clean();
            }
            echo json_encode(['error' => 'Unauthorized', 'message' => 'Authentication required']);
            exit();
        }
        
        // Double-check user status
        if (!isset($user['status']) || $user['status'] !== 'active') {
            http_response_code(401);
            header('Content-Type: application/json');
            if (ob_get_level()) {
                ob_end_clean();
            }
            echo json_encode(['error' => 'Unauthorized', 'message' => 'Account is not active']);
            exit();
        }
        
        return $user;
    }
    
    /**
     * Check if user has required role
     */
    public static function requireRole($pdo, $allowedRoles) {
        $user = self::requireAuth($pdo);
        if (!in_array($user['role'], $allowedRoles)) {
            http_response_code(403);
            header('Content-Type: application/json');
            echo json_encode(['error' => 'Forbidden', 'message' => 'Insufficient permissions']);
            exit();
        }
        return $user;
    }
}
?>

