<?php
/**
 * Router for PHP built-in dev server
 * Serves static files directly, routes everything else through index.php
 */

$uri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);

// Serve static files directly
if ($uri !== '/' && file_exists(__DIR__ . $uri)) {
    return false; // Let PHP built-in server handle static files
}

// Route everything else through index.php
require __DIR__ . '/index.php';
