<?php
/**
 * GeneratorZaParoli.bg — Entry point
 * Routes: / (main), /privacy (privacy policy)
 */

$uri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);

// Route: /privacy
if ($uri === '/privacy' || $uri === '/privacy/') {
    require __DIR__ . '/privacy.php';
    exit;
}

$title = 'Генератор за Пароли | Създай сигурна парола онлайн | GeneratorZaParoli.bg';
$description = 'Безплатен генератор за сигурни пароли на български. Създай уникални, криптографски сигурни пароли с едно кликване. Без регистрация, без изпращане на данни.';
$canonical = 'https://generatorzaparoli.bg/';

// Read template
$html = file_get_contents(__DIR__ . '/_template.html');

if ($html === false) {
    http_response_code(500);
    echo 'Error loading template';
    exit;
}

// Replace meta tags
$html = preg_replace(
    '/<title>.*?<\/title>/',
    '<title>' . htmlspecialchars($title) . '</title>',
    $html
);

$html = preg_replace(
    '/<meta name="description" content=".*?">/',
    '<meta name="description" content="' . htmlspecialchars($description) . '">',
    $html
);

$html = preg_replace(
    '/<link rel="canonical" href=".*?">/',
    '<link rel="canonical" href="' . htmlspecialchars($canonical) . '">',
    $html
);

echo $html;
