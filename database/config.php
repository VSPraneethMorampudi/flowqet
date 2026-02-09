<?php
// Database Configuration for Flowqet
// Load environment variables from .env file

// Load .env file
$envFile = __DIR__ . '/.env';
$envLoaded = false;
if (file_exists($envFile) && is_readable($envFile)) {
    $lines = file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    foreach ($lines as $line) {
        $line = trim($line);
        // Skip empty lines and comments
        if (empty($line) || strpos($line, '#') === 0) continue;
        // Skip lines without equals sign
        if (strpos($line, '=') === false) continue;
        
        // Split key and value
        $parts = explode('=', $line, 2);
        if (count($parts) === 2) {
            $key = trim($parts[0]);
            $value = trim($parts[1]);
            // Remove quotes if present
            $value = trim($value, '"\'');
            $_ENV[$key] = $value;
            $envLoaded = true;
        }
    }
    if ($envLoaded) {
        error_log(".env file loaded successfully from: " . $envFile);
    }
} else {
    error_log("WARNING: .env file not found or not readable at: " . $envFile);
    error_log("Using default database configuration values");
}

// Use environment variables with fallback to defaults (for backward compatibility)
// Note: On Hostinger, using '127.0.0.1' instead of 'localhost' can avoid SSL issues
$defaultHost = '127.0.0.1'; // Use 127.0.0.1 instead of localhost to avoid SSL socket issues
define('DB_HOST', $_ENV['DB_HOST'] ?? $defaultHost);
define('DB_NAME', $_ENV['DB_NAME'] ?? 'u357824300_Flowqet_DB');
define('DB_USER', $_ENV['DB_USER'] ?? 'u357824300_Praneeth');
define('DB_PASS', $_ENV['DB_PASS'] ?? 'Valmiki890*');
define('DB_CHARSET', $_ENV['DB_CHARSET'] ?? 'utf8mb4');

// Global variable to store last connection error (for diagnostics)
$GLOBALS['DB_LAST_ERROR'] = null;

// Create database connection
function getDBConnection() {
    static $pdo = null;
    global $DB_LAST_ERROR;
    
    // Check if existing connection is still valid
    if ($pdo !== null) {
        try {
            // Quick check if connection is still alive
            $pdo->query("SELECT 1");
            return $pdo;
        } catch (PDOException $e) {
            // Connection is dead, reset it
            error_log("Existing connection is dead, creating new one: " . $e->getMessage());
            $pdo = null;
        }
    }
    
    try {
        // For Hostinger: Convert 'localhost' to '127.0.0.1' to avoid SSL socket issues
        // Using 'localhost' can trigger Unix socket connections which may require SSL
        // Using '127.0.0.1' forces TCP connection which typically doesn't use SSL
        $host = DB_HOST;
        if ($host === 'localhost') {
            $host = '127.0.0.1';
        }
        
        // On Hostinger, sometimes you need to specify port 3306 explicitly
        // Build DSN for Hostinger with explicit port
        $dsn = "mysql:host=" . $host . ";port=3306;dbname=" . DB_NAME . ";charset=" . DB_CHARSET;
        
        $options = [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
            PDO::ATTR_PERSISTENT         => false, // Don't use persistent connections
            PDO::ATTR_TIMEOUT            => 10, // 10 second timeout
        ];
        
        // Don't set any SSL options - this prevents PDO from attempting SSL connections
        // On Hostinger, local database connections don't require SSL
        
        // Log connection attempt for debugging (remove sensitive info in production)
        error_log("Attempting database connection - Host: " . $host . ", DB: " . DB_NAME . ", User: " . DB_USER);
        
        // Create connection with timeout
        $pdo = new PDO($dsn, DB_USER, DB_PASS, $options);
        
        // Set additional connection attributes after connection
        $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        
        // Set charset
        $pdo->exec("SET NAMES " . DB_CHARSET);
        
        // Test the connection with a simple query
        $pdo->query("SELECT 1");
        
        error_log("Database connection successful");
        $DB_LAST_ERROR = null; // Clear error on success
        return $pdo;
    } catch (PDOException $e) {
        // Store error for diagnostics
        $DB_LAST_ERROR = [
            'message' => $e->getMessage(),
            'code' => $e->getCode(),
            'host' => DB_HOST,
            'database' => DB_NAME,
            'user' => DB_USER
        ];
        
        // Log detailed error
        $errorMsg = "Database connection failed: " . $e->getMessage() . " (Code: " . $e->getCode() . ")";
        error_log($errorMsg);
        error_log("Connection details - Host: " . DB_HOST . ", DB: " . DB_NAME . ", User: " . DB_USER);
        return null;
    } catch (Exception $e) {
        $DB_LAST_ERROR = [
            'message' => $e->getMessage(),
            'code' => $e->getCode(),
            'type' => get_class($e)
        ];
        error_log("Unexpected error in getDBConnection: " . $e->getMessage());
        error_log("Error type: " . get_class($e));
        return null;
    }
}

// Function to get last connection error (for diagnostics)
function getDBLastError() {
    global $DB_LAST_ERROR;
    return $DB_LAST_ERROR;
}

