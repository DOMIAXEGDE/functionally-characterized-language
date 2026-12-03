<?php
declare(strict_types=1);

// The browser posts a Matrix session. The compiler has no user-supplied
// process arguments, paths, plugins or executable widget programs.
function failRequest(int $status, string $message): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['error' => $message], JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    failRequest(405, 'Post a book to compile it.');
}
if (strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0])) !== 'application/json') {
    failRequest(415, 'The book must be sent as JSON.');
}
$maxBytes = 32 * 1024 * 1024;
$input = file_get_contents('php://input', false, null, 0, $maxBytes + 1);
if ($input === false || strlen($input) > $maxBytes) {
    failRequest(413, 'The book exceeds the 32 MiB compiler limit.');
}
$configured = getenv('BOOK_WEAVER_PYTHON');
$command = [$configured ?: (PHP_OS_FAMILY === 'Windows' ? 'py' : 'python3')];
array_push($command, '-B', __DIR__ . DIRECTORY_SEPARATOR . 'book-compiler.py');
// File streams also work on Windows where large subprocess pipes can deadlock.
$requestFile = tmpfile();
$result = tmpfile();
$errors = tmpfile();
if (!$requestFile || !$result || !$errors || fwrite($requestFile, $input) !== strlen($input)) {
    failRequest(500, 'Could not prepare a temporary file for PDF compilation.');
}
rewind($requestFile);
$process = proc_open($command, [$requestFile, $result, $errors], $pipes, __DIR__, null, ['bypass_shell' => true]);
if (!is_resource($process)) {
    failRequest(503, 'Could not start Python. Set BOOK_WEAVER_PYTHON to a Python executable with Tk and ReportLab.');
}
$status = proc_close($process);
rewind($errors);
$detail = trim(stream_get_contents($errors, 1600));
if ($status !== 0) {
    if ($status === 124) {
        failRequest(422, 'PDF compilation exceeded 45 seconds. Try a smaller page range.');
    }
    failRequest(422, $detail ?: 'Could not run the Matrix compiler. Check BOOK_WEAVER_PYTHON, Tk and ReportLab.');
}
rewind($result);
if (fread($result, 5) !== '%PDF-') {
    failRequest(500, 'The Matrix compiler did not return a PDF.');
}
rewind($result);
header('Content-Type: application/pdf');
header('Content-Length: ' . fstat($result)['size']);
fpassthru($result);
