<?php
/**
 * GeneratorZaParoli.bg — Rating API
 * GET: returns { avg, count }
 * POST: submits a rating { score: 1-5 }, returns updated { avg, count }
 */

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$dataFile = __DIR__ . '/data/ratings.json';

// Ensure data directory exists
if (!is_dir(__DIR__ . '/data')) {
    mkdir(__DIR__ . '/data', 0755, true);
}

// Load existing data
function loadRatings() {
    global $dataFile;
    if (!file_exists($dataFile)) {
        return ['ratings' => [], 'sum' => 0, 'count' => 0];
    }
    $data = json_decode(file_get_contents($dataFile), true);
    if (!$data || !isset($data['count'])) {
        return ['ratings' => [], 'sum' => 0, 'count' => 0];
    }
    return $data;
}

// Save data
function saveRatings($data) {
    global $dataFile;
    file_put_contents($dataFile, json_encode($data), LOCK_EX);
}

// GET: fetch ratings
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $data = loadRatings();
    $avg = $data['count'] > 0 ? $data['sum'] / $data['count'] : 0;
    echo json_encode([
        'avg' => round($avg, 1),
        'count' => $data['count']
    ]);
    exit;
}

// POST: submit rating
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true);

    if (!$input || !isset($input['score'])) {
        http_response_code(400);
        echo json_encode(['error' => 'Missing score']);
        exit;
    }

    $score = intval($input['score']);
    if ($score < 1 || $score > 5) {
        http_response_code(400);
        echo json_encode(['error' => 'Score must be between 1 and 5']);
        exit;
    }

    // Rate limiting by IP (simple)
    $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
    $data = loadRatings();

    // Check if this IP already voted (last 24h)
    $now = time();
    if (isset($data['votes'][$ip]) && ($now - $data['votes'][$ip]) < 86400) {
        // Already voted recently, still return current data
        $avg = $data['count'] > 0 ? $data['sum'] / $data['count'] : 0;
        echo json_encode([
            'avg' => round($avg, 1),
            'count' => $data['count'],
            'already_voted' => true
        ]);
        exit;
    }

    // Record the vote
    $data['sum'] += $score;
    $data['count'] += 1;
    if (!isset($data['votes'])) $data['votes'] = [];
    $data['votes'][$ip] = $now;

    // Clean old votes (older than 30 days) to prevent file bloat
    foreach ($data['votes'] as $voteIp => $voteTime) {
        if (($now - $voteTime) > 2592000) {
            unset($data['votes'][$voteIp]);
        }
    }

    saveRatings($data);

    $avg = $data['count'] > 0 ? $data['sum'] / $data['count'] : 0;
    echo json_encode([
        'avg' => round($avg, 1),
        'count' => $data['count']
    ]);
    exit;
}

http_response_code(405);
echo json_encode(['error' => 'Method not allowed']);
