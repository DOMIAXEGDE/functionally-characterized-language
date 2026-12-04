# Semantic Integer OS

A local browser desktop for the Charset App from `sequential-bigInt-hash/operator-map.js`. It opens with an editable example from the project's keyword system. **Semantic Files → Library** contains the nine individual language records and the combined language file.

## Run

From this directory, run PHP 8 or later and open the address below in a modern browser.

```powershell
php -S 127.0.0.1:8187 -t .
```

[Open the desktop](http://127.0.0.1:8187/). The runtime uses the files in this directory and requires no package installation. **My files** persists in IndexedDB in the browser profile for this address. **Download record** makes a portable copy.

## Terminal Shell

[Open Terminal Shell](http://127.0.0.1:8187/?app=terminal-shell). Enter `charset/encode` under **Event path**, choose **Use example arguments**, then **Invoke event**. The transcript shows `1152195` for `{"text":"AA"}`. Use **Browse paths** to explore the catalog. Path names and JSON arguments work the same way in the console and in scripts.

| Task | Event path or control |
| --- | --- |
| Inspect the desktop | `desktop/apps` lists installed apps. `desktop/windows` reports active and minimized windows. `desktop/focus`, `desktop/place` and related commands operate on an application ID. |
| Work with records and integers | `files/list`, `files/read` and `files/save` use the desktop workspace. `charset/` contains the codec, variables and combination exports. `data/render` produces a Crosswalk representation. |
| Build and test a deployment | Generate and install types with `widget-types/generate` and `widget-types/install-set`. Use `widget-types/instantiate` to make bound widgets. `applications/simulate` takes a definition and ordered page or widget events, then returns the trace and final widget values. `applications/deploy` publishes the definition. To update it, pass the version returned by `applications/get` as `expected`. |
| Operate an application | `apps/<id>/open` accepts an optional `payload`. For a woven app, `pages/<page-id>`, `widgets/<widget-id>` and `state` follow that same app prefix. Read a field with `{}` from any page. Passing `{"value":"..."}` commits text on the owning page. Invoking a button with `{}` clicks it. Deployed and revised widgets appear immediately. |
| Operate Book Weaver | Send `{"value":"Chapter One"}` to `apps/book-weaver/widgets/page-title`. Read the Matrix session at `apps/book-weaver/manuscript`. Supply `{"book": ...}` to import a session. |
| Drive native controls | `apps/<id>/controls` lists current controls, values and select options. Pass a returned `id` and an `event` to `apps/<id>/control`. Supported events are `click`, `input`, `change` and `keydown`. Inputs accept a string or a checkbox boolean. Keyboard events accept a `key` and modifier flags. File inputs accept `file.name` with `file.text` or `file.base64`. This path acknowledges DOM dispatch. Named service and widget paths also await the operation's result. |
| Inspect desktop notifications | `events/history` returns the last 100 bus events, including window lifecycle and deployment notifications. `events/emit` publishes a named event with optional JSON detail. |

### Run a script file

Both `encode-text.php` and `encode-text.js` ship in [scripts/](scripts/). Choose a filename, enter `{"text":"AA"}` in **Arguments (JSON)**, and select **Run script**. The transcript shows each event and the script's return value. **Download full output** saves the latest result when it exceeds the preview.

To add a script, save a trusted developer-authored file in that directory and choose **Refresh scripts**. Basenames accept up to 80 lowercase ASCII letters, digits, underscores and hyphens, starting with a letter or digit. JavaScript modules export `run(shell, input)`. For example, this script reads the title in the currently installed Book Weaver.

```js
export async function run(shell, input) {
    const path = 'apps/book-weaver/widgets/title';
    if (!shell.list().some(entry => entry.path === path)) throw new Error('Book Weaver is unavailable.');
    return shell.invoke(path, input);
}
```

For PHP, copy the bundled example. Keep the `SEMANTIC_INTEGEROS_TERMINAL` guard first and put script logic inside the returned closure. On its first call, `$shell->step` is zero and `$shell->paths` contains the browser's live catalog. Return `$shell->invoke($path, $arguments, $nextState)` to request an event. PHP receives a fresh call with the same input, the supplied state, the event result and the incremented step. A normal JSON-compatible return value finishes the run. Keep side effects in the step that owns them. [PHP example](scripts/encode-text.php)

Each script run can dispatch up to 256 events. **Stop script** releases the console and prevents further shell calls. An event already in progress can still finish. Pass `shell.signal` to asynchronous JavaScript work that supports cancellation. Synchronous JavaScript must yield before the browser can process Stop.

### Extend or rebuild the shell

Weaver discovers pages and widgets from deployed definitions. To advertise a native app operation before its window opens, add an `eventPaths` entry to its existing JSON manifest. The following entry appears at `apps/<id>/events/selection/read`.

```json
{"eventPaths":{"selection/read":{"description":"Read the current selection.","example":{}}}}
```

Return an `invokePath(name, args)` method from the app's `mount` function that handles the named operation and returns JSON-compatible data or a promise. Use strings for exact integers beyond JavaScript's safe integer range. An app can also call `services.paths.register(name, description, example, handler)` for session-only commands under `extensions/<name>`. Call its returned function in `dispose()` to remove the path. Newly installed native manifests are discovered on desktop reload.

To rebuild the shipped design, open **Widget Studio → Open source → Terminal Shell widget generator**, then choose **Generate types** and **Install set**. In **Application Weaver → Project**, choose **Build Terminal Shell from palette**. **Simulate** provides an isolated catalog with `desktop/apps`, `charset/encode` and an example script. **Deploy update → Open deployed app** opens the live desktop catalog. Desktop startup installs missing components and preserves edited deployments.

## Book Weaver

[Open Book Weaver](http://127.0.0.1:8187/?app=book-weaver) or select **Book Weaver** on the desktop. On first use, the desktop installs the generated widget types, simulates the three-page design and saves its deployment in this browser profile.

- **Write**. Start typing on a blank page, or use **Find a block type** and **Insert a block** to place one of the 23 Matrix content types. **Organize pages** adds, duplicates and reorders pages. **Search manuscript** looks through page titles and block content. In a code block, Ctrl+Enter submits the exact text and Escape discards the draft.
- **Design**. Drag a block on the page layout, or enter its position and size in pixels. Choose a paper size and orientation and apply them to a page, the whole manuscript or future pages. Under **Block properties**, select an individual property and apply the edit to one block or matching blocks. Configuration cards run when you explicitly apply them.
- **Compile**. Select all pages, the current page or a page range, then choose **Preview PDF** or **Download PDF**. Pages retain their authored dimensions and positions. Use the proof to check that passages fit their pages.

The deployed editor saves the current manuscript in browser storage. **Manuscript → Download manuscript JSON** saves a portable Matrix session, including its templates and submitted programs. **Open manuscript JSON** restores it. Weaver simulations use a separate, temporary manuscript.

### Generate and deploy the design

1. In **Widget Studio**, select **Open source → Book Weaver widget generator**, then **Generate types** and **Install set**. The set contains 37 editor controls and 23 Matrix block insertion types. You can preview each type individually.
2. In **Application Weaver**, choose **Project → Build Book Weaver from palette**. The Write, Design and Compile pages contain editable instances of the installed types. Select **Insert a block** in the outline to choose the kinds offered in that menu.
3. Select **Simulate** to try a manuscript and inspect the event log. Choose **Back to design**, **Deploy update** and **Open deployed app** to launch the saved design. The **Edit deployed application** group reopens a deployed revision.

### PDF compiler

PDF preview and download use `../PDF_out/pdf-widget-matrix-v3.py` through PHP and a local Python installation with Tk, ReportLab and Pillow. On Windows, the server starts Python with the `py` launcher. On other platforms it uses `python3`. Set `BOOK_WEAVER_PYTHON` before starting PHP to select a different interpreter. Keep the repository layout intact so the compiler can find the engine.

The browser compiler renders the stock catalog and straight-line custom drawing programs, including styled text, shapes and property lookups. For plugins or programs that need the full Python runtime, open the exported manuscript JSON in PDF Widget Matrix. When a page links to a PNG on disk, **Compile** lists the file and the blocks that use it. Choose the PNG, check its thumbnail, and select **Embed PNG**. The existing blocks keep their positions and sizes, and the image travels with the saved manuscript.

## Charset operations

| Desktop path | Result |
| --- | --- |
| Charset → Encode | Counts characters and words as you type. **Calculate ID** converts the source text to its exact decimal integer, then checks its seven-digit color indexes for a valid square grid. **Download record** writes the ID, a tab, two LF characters and the original text to a file named for the number of color indexes. |
| Charset → Decode | Converts a nonnegative decimal integer into its shortest text in the same alphabet. Space is digit zero, so leading spaces disappear and ID zero decodes to the empty string. The record file retains the original text. |
| Charset → Generate | Downloads fixed-width combinations in alphabet order, including leading spaces, LF and tab. The form shows the exact search-space size and export count. A background worker and a cancellable foreground mode produce the same bytes. |
| Charset → Find variables | Decodes the first 100 positive multiples of the input, previews the first ten and exports all 100 as integer, tab and text. |

The alphabet has 34,914 digits in the reference order. For example, `AA` encodes to `1152195`. Generation supports widths 1–1024 and writes at most one million combinations, subject to a conservative 32 MiB UTF-8 budget. Files can contain literal LF and tab symbols within a combination.

## Open a project record

1. Click **Open file** in Charset. Semantic Files opens the pointer-widget record and verifies the stored integer against its source text.
2. Click **Decode stored ID**, then **Decode ID**, to recover the declaration. **Open text in Charset** takes the other direction.
3. To inspect a downloaded record, choose **Import text file** in Semantic Files. **My files** shows the original text and whether it matches the stored ID. Saving or importing a duplicate filename leaves the existing file intact.

## Build an application with Weaver

Open **Application Weaver** from Start or the **Weaver** desktop icon. The editor opens the **Integer notebook** example with its **Encode text** button selected.

1. Choose **Simulate**, enter `AA` in **Source text** and click **Encode text**. **Integer ID** should show `1152195`. The event log shows which widget ran and how many actions completed. **Restart simulation** restores the authored initial values.
2. Choose **Back to design**. To start from an empty page, choose **Project… → New application**. Set the title and application ID under **Application settings**. Add pages and use **Widget type → Add widget** to place headings, text inputs, buttons and outputs on the selected page.
3. Select an input or button in the outline and choose **Add action**. Its program runs in order when the input commits a change or the button is clicked. Pick widgets to read or write, set literal text, copy values, add exact integers, encode or decode using the Charset App, or open a page. A failed action reports the step and rolls back the event's changes.
4. Choose **Deploy**, then **Open deployed app**. The desktop and Start menu launch the saved application in its own window. Deployments persist in IndexedDB for this browser profile and address. Each launch starts with the authored widget values.

**Project…** also lists deployed applications for editing. **Deploy update** replaces the loaded revision and closes its running window. Changing the application ID creates a separate deployment. The current design draft survives reloads in the same browser tab.

The widget matrix's page, template and runtime patterns are implemented in `apps/weaver-runtime.js`. Each versioned JSON definition contains pages, typed widgets and ordered event programs. Simulation and deployed applications use the same validator, interpreter and renderer.

## Generate programmable widget types

Open **Deploy Application Weaver Widgets** from Start or the **Widget Studio** desktop icon. The built-in **Counter generator** produces two reusable buttons from one JSON source.

1. Choose **Counter down** under **Generated types** and click **Add -1** in the runtime preview. The fixture named **total** changes from `0` to `-1`. **Reset preview** restores its initial value.
2. Edit a row in `forEach` or add another row with a unique direction and a signed integer step. Choose **Generate types** or press Ctrl+Enter. Each row fills in the `emit` definition. For example, `${direction}` determines the type ID and `${step}` supplies its default increment. The **Generated definition** panel shows the result.
3. Select the type you want and choose **Deploy type → Use in Weaver**. In the Weaver example, select **Integer ID** in the outline and set its **Initial value** to `0`. Under **New widget parameters**, bind **total** to that output, choose the increment and click **Add widget**. **Simulate** runs the new button. **Deploy** installs the application.

A studio source can also be a single type definition. Each type has a palette ID and title, a base control, optional parameters, and an event program. Use `{{name}}` for a value supplied when the widget is added to an application. Parameters can hold text, an exact integer, a widget reference or a page reference. An input can use `{{self}}` to read or write its own value. Button clicks and input changes execute the same operations available in Weaver's action editor.

**Open source…** lists deployed types for revision. **Deploy update** changes the type used for future instances. Existing application widgets carry their own type definition, bindings and editable event program. Widget types persist in IndexedDB for this browser profile and address. The current generator source also survives reloads in the same tab.

### Produce Crosswalk 001 data

Open **Widget Studio → Crosswalk data…**. Choose an input or output widget and a target, then enter a value. **Explicit family** checks the literal against the selected family. **Infer from value** determines the family from the literal. The result shows the target representation, its dictionary number and its mapping classification. Select a cell in **Crosswalk 001 matrix** to load an example.

**Use this widget** creates editable Studio source for one cell. **Generate all 98** creates a generator covering the 14 families across C, C++, Python, TypeScript, Wasm, x86-64 and Container in the selected mode. **Deploy type → Use in Weaver** adds a generated type to an application. Simulation and deployed windows display the target representation and crosswalk cell. Under **Generated definition**, **Save to My files** stores a portable `.widget.json` definition that Semantic Files can reopen in Widget Studio.

| Literal in inference mode | Produced family |
| --- | --- |
| `true`, `false` | Boolean |
| Negative or nonnegative integer, decimal or hexadecimal | Smallest fitting signed or unsigned width respectively, from 8 through 64 bits |
| `1.5`, `0.1` | F32 when the parsed finite binary64 value fits binary32 exactly, otherwise F64 |
| `[0,127,255]` or `hex:00 7f ff` | Bytes, or V128 for exactly 16 octets |
| `&buffer`, `@0x1000`, `null` | Pointer |

Explicit selection resolves ambiguous literals. For example, `1` can be Boolean, S64 or F64, and an explicit Bytes value can contain exactly 16 octets. Integers retain their full precision through JSON persistence. Numeric pointers use a 64-bit address model, with memory32 or memory64 selected for Wasm addresses. Symbolic pointers require the host to resolve a name. **Download bytes** exports the little-endian payload when the value has concrete bytes. Container passes the family value through. Target code fragments use the headers, ABI, memory or host bindings appropriate to that target.

In generator JSON, an input or output widget's `dataType` holds its `family` and `target`. Use `"family":"auto"` for inference and keep the original literal in `value`. A widget without a data descriptor uses the original text behavior. Event programs can set or copy typed values and add to numeric values. A failed conversion leaves the event's previous values and page intact.

Bindings accept the same family names. For example, declare `{"name":"seed","kind":"U64","default":"18446744073709551615"}` in `parameters` and use `"value":"{{seed}}"` to initialize a U64 widget. Weaver validates the bound literal when adding or regenerating the instance.

**Install set (98)** installs the generated family/target set in one transaction. Identical installed types can be reused. If an ID already has a different definition, the studio identifies it and leaves the catalog intact.

## Architecture and checks

`index.php` discovers the JSON app manifests in `apps/`, following the Genesis OS application registry pattern. The desktop starts each module in a managed window and supplies a file service, launch method, notifications and lifecycle events. Desktop icons and the searchable Start menu share the registry. Window titles support drag and double-click to maximize. The taskbar switches and restores applications. Minimized windows retain their current work.

`assets/charset.js` contains the positional codec and generators. The alphabet and integer arithmetic are shared by the Charset UI, the worker and Semantic Files. The original desktop's other Operator tools have independent event paths.

Run the regression suite with Node.js 22.7 or later from this directory.

```powershell
node --test
```

The suite covers Charset operations, bundled records, Weaver program validation, session isolation, navigation, rollback and widget type generation. With the PHP server running, open [the deployment checks](http://127.0.0.1:8187/tests/deployments.html) to exercise application and widget type installation, revision conflicts and restoration in disposable IndexedDB databases.
