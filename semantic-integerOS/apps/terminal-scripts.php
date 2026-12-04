<?php
declare(strict_types=1);

// A PHP script yields one browser event by returning invoke(), or finishes by
// returning a JSON value. The browser supplies the live paths and event result.
final class TerminalEventCall
{
    public function __construct(public string $path, public object $args, public mixed $state) {}
}

final class TerminalScriptContext
{
    public function __construct(
        public array $paths,
        public mixed $input,
        public int $step,
        public mixed $state,
        public mixed $result
    ) {}

    public function invoke(string $path, array|stdClass $args = [], mixed $nextState = null): TerminalEventCall
    {
        foreach ($this->paths as $entry) {
            if ($entry->path === $path) {
                return new TerminalEventCall($path, (object) $args, $nextState);
            }
        }
        throw new InvalidArgumentException("Unknown event path: $path");
    }
}

function terminalResponse(int $status, mixed $body): void
{
    $json = json_encode($body, JSON_THROW_ON_ERROR | JSON_INVALID_UTF8_SUBSTITUTE);
    http_response_code($status);
    echo $json;
    exit;
}

function terminalScripts(): array
{
    $scripts = [];
    foreach (glob(dirname(__DIR__) . '/scripts/*') ?: [] as $file) {
        if (!is_file($file) || is_link($file) ||
            !preg_match('/\A([a-z0-9][a-z0-9_-]{0,79})\.(js|php)\z/', basename($file), $match)) {
            continue;
        }
        $language = $match[2] === 'js' ? 'javascript' : 'php';
        $scripts[] = ['id' => $match[1], 'language' => $language, 'file' => $file];
    }
    return $scripts;
}

function terminalRunPhp(string $file, TerminalScriptContext $context): mixed
{
    define('SEMANTIC_INTEGEROS_TERMINAL', true);
    $script = require $file;
    if (!($script instanceof Closure)) {
        throw new RuntimeException('A PHP script file must return a closure.');
    }
    return $script($context);
}

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('Cross-Origin-Resource-Policy: same-origin');
$scripts = terminalScripts();
$method = $_SERVER['REQUEST_METHOD'] ?? '';
if ($method === 'GET') {
    $entries = [];
    foreach ($scripts as $script) {
        $entry = ['id' => $script['id'], 'language' => $script['language']];
        if ($script['language'] === 'javascript') {
            $entry['revision'] = hash_file('sha256', $script['file']);
        }
        $entries[] = $entry;
    }
    terminalResponse(200, $entries);
}
if ($method !== 'POST') {
    header('Allow: GET, POST');
    terminalResponse(405, ['error' => 'Use GET to list scripts or POST to run a PHP script.']);
}
// Same-site sibling origins also have separate desktops. An explicit JSON
// content type below keeps HTML forms from invoking these trusted files.
$site = $_SERVER['HTTP_SEC_FETCH_SITE'] ?? '';
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$scheme = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off' ? 'https' : 'http';
$expectedOrigin = $scheme . '://' . ($_SERVER['HTTP_HOST'] ?? '');
if (($site !== '' && $site !== 'same-origin') ||
    ($origin !== '' && strcasecmp($origin, $expectedOrigin) !== 0)) {
    terminalResponse(403, ['error' => 'PHP scripts must be invoked from this desktop origin.']);
}
if (strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0])) !== 'application/json') {
    terminalResponse(415, ['error' => 'Send the PHP script request as JSON.']);
}
$byteLimit = 32 * 1024 * 1024;
$body = file_get_contents('php://input', false, null, 0, $byteLimit + 1);
if ($body === false || strlen($body) > $byteLimit) {
    terminalResponse(413, ['error' => 'The PHP script request exceeds 32 MiB.']);
}
try {
    $request = json_decode($body, false, 512, JSON_THROW_ON_ERROR | JSON_BIGINT_AS_STRING);
} catch (JsonException $error) {
    terminalResponse(400, ['error' => 'Invalid script request JSON: ' . $error->getMessage()]);
}
if (!($request instanceof stdClass) || !is_string($request->id ?? null) ||
    !is_array($request->paths ?? null) || !is_int($request->step ?? null) ||
    $request->step < 0 || $request->step > 256) {
    terminalResponse(400, ['error' => 'Expected a script ID, a path catalog and a step number between 0 and 256.']);
}
foreach ($request->paths as $entry) {
    if (!($entry instanceof stdClass) || !is_string($entry->path ?? null) || $entry->path === '') {
        terminalResponse(400, ['error' => 'Each catalog entry needs an event path.']);
    }
}
foreach ($scripts as $script) {
    if ($script['language'] !== 'php' || $script['id'] !== $request->id) {
        continue;
    }
    $context = new TerminalScriptContext(
        $request->paths, $request->input ?? null, $request->step, $request->state ?? null, $request->result ?? null
    );
    try {
        ob_start();
        try {
            $value = terminalRunPhp($script['file'], $context);
        } finally {
            ob_end_clean();
        }
        if ($value instanceof TerminalEventCall) {
            terminalResponse(200, ['kind' => 'invoke', 'path' => $value->path, 'args' => $value->args, 'state' => $value->state]);
        }
        terminalResponse(200, ['kind' => 'return', 'value' => $value]);
    } catch (Throwable $error) {
        terminalResponse(422, ['error' => $error->getMessage()]);
    }
}
terminalResponse(404, ['error' => 'Unknown installed PHP script.']);
