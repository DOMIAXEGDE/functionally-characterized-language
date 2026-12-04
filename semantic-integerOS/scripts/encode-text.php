<?php
declare(strict_types=1);

if (!defined('SEMANTIC_INTEGEROS_TERMINAL')) {
    http_response_code(404);
    return;
}

return static function (TerminalScriptContext $shell): mixed {
    $text = $shell->input->text ?? 'AA';
    if ($shell->step === 0) {
        return $shell->invoke('charset/encode', ['text' => $text], 'encoded');
    }
    if ($shell->state === 'encoded') {
        return ['text' => $text, 'id' => $shell->result];
    }
    throw new InvalidArgumentException('Unknown encode-text continuation.');
};
