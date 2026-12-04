<?php
declare(strict_types=1);

// Follow the Genesis app registry pattern. Both launch surfaces use these manifests.
$registry = [];
foreach (glob(__DIR__ . '/apps/*.json') as $path) {
    $registry[] = json_decode(file_get_contents($path), true, 512, JSON_THROW_ON_ERROR);
}
$records = array_map('basename', glob(__DIR__ . '/records/*.txt'));
$jsonFlags = JSON_THROW_ON_ERROR | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_QUOT;
?>
<!doctype html>
<html lang="en" data-theme="vintage">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="dark light">
    <meta name="theme-color" content="#0b120e">
    <meta name="application-name" content="Semantic Integer OS">
    <link rel="icon" href="data:,">
    <link rel="stylesheet" href="assets/desktop.css">
    <link rel="stylesheet" href="apps/application-weaver.css">
    <link rel="stylesheet" href="apps/widget-studio.css">
    <link rel="stylesheet" href="apps/book-editor.css">
    <link rel="stylesheet" href="apps/terminal-shell.css">
    <title>Semantic Integer OS</title>
</head>
<body>
    <header class="system-bar">
        <h1><span class="system-mark" aria-hidden="true"></span>Semantic Integer <b>OS</b></h1>
        <div class="system-context"><span class="workspace-indicator" aria-hidden="true"></span>Local workspace</div>
        <label class="theme-control">Theme
            <select id="theme-select">
                <option value="vintage">Vintage</option><option value="dark">Dark</option>
                <option value="light">Light</option><option value="blue">Blue</option>
            </select>
        </label>
    </header>
    <main id="desktop" aria-label="Desktop">
        <nav id="launchers" aria-label="Desktop applications"></nav>
        <div id="windows" aria-label="Application windows"></div>
        <noscript>Enable JavaScript to use the desktop applications.</noscript>
    </main>
    <section id="start-menu" aria-label="Start menu" hidden>
        <h2>Applications</h2>
        <input type="search" id="app-search" aria-label="Search applications" placeholder="Search applications" autocomplete="off">
        <div id="app-list"></div>
    </section>
    <div id="notification" role="status" aria-live="polite"></div>
    <footer class="taskbar">
        <button id="start-button" type="button" aria-controls="start-menu" aria-expanded="false"><span class="start-icon" aria-hidden="true">⊞</span> Start</button>
        <nav id="tasks" aria-label="Running applications"></nav>
        <time id="clock"></time>
    </footer>
    <script type="application/json" id="app-registry"><?= json_encode($registry, $jsonFlags) ?></script>
    <script type="application/json" id="record-catalog"><?= json_encode($records, $jsonFlags) ?></script>
    <script type="module" src="assets/desktop.js"></script>
</body>
</html>
