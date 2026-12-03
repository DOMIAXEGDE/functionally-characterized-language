import { DATA_EXAMPLES, DATA_FAMILIES, DATA_TARGETS, crosswalkCell, produceData, renderData } from './weaver-data.js';

function typeId(family, target, base, implicit) {
    const platform = target === 'C++' ? 'cpp' : target.toLowerCase();
    return [implicit ? 'inferred' : 'typed', family.toLowerCase(), platform, base].join('-');
}

export function dataWidgetSource(literal, selection, target, base) {
    if (base !== 'input' && base !== 'output') throw new Error('Choose an input or output widget.');
    const { family } = produceData(literal, selection);
    crosswalkCell(family, target);
    return {
        version: 1, id: typeId(family, target, base, selection === 'auto'), title: family + ' · ' + target + ' ' + base,
        base, label: family + ' value', value: literal, dataType: { family: selection, target },
        parameters: [], program: []
    };
}

/** Emit editable Studio source. In inference mode the emitted descriptor contains no family hint. */
export function crosswalkGenerator(implicit, base) {
    if (base !== 'input' && base !== 'output') throw new Error('Choose an input or output widget.');
    return {
        forEach: DATA_FAMILIES.flatMap(family => DATA_TARGETS.map(target => ({
            id: typeId(family, target, base, implicit), family, target, sample: DATA_EXAMPLES[family]
        }))),
        emit: {
            version: 1, id: '${id}', title: '${family} · ${target} ' + base, base, label: '${family} value',
            value: '${sample}', dataType: { family: implicit ? 'auto' : '${family}', target: '${target}' },
            parameters: [], program: []
        }
    };
}

export function mountDataComposer(dialog, acceptSource) {
    dialog.innerHTML = `
        <div class="ws-data-head"><h3>Produce crosswalk data</h3>
            <button type="button" class="weaver-link" data-do="close" aria-label="Close data composer">Close</button></div>
        <div class="ws-data-fields">
            <label>Production mode<select name="mode"><option value="auto">Infer from value</option><option value="explicit">Explicit family</option></select></label>
            <label><span class="ws-family-label">Example value</span><select name="family"></select></label>
            <label>Target<select name="target"></select></label>
            <label>Widget base<select name="base"><option value="input">Text input</option><option value="output">Output</option></select></label>
        </div>
        <label class="ws-literal">Value<textarea name="literal" rows="2" spellcheck="false"></textarea></label>
        <div class="ws-data-cell" aria-live="polite">
            <strong></strong><span></span><pre></pre><small></small>
        </div>
        <details class="ws-matrix"><summary>Crosswalk 001 matrix</summary><div></div></details>
        <div class="ws-data-actions">
            <button type="button" class="primary" data-do="single">Use this widget</button>
            <button type="button" class="secondary" data-do="all">Generate all 98</button>
            <button type="button" class="weaver-link" data-do="bytes">Download bytes</button>
        </div>`;
    const $ = selector => dialog.querySelector(selector);
    const mode = $('[name="mode"]'), family = $('[name="family"]'), target = $('[name="target"]');
    const base = $('[name="base"]'), literal = $('[name="literal"]');
    const action = name => $('[data-do="' + name + '"]');
    for (const key of DATA_FAMILIES) family.add(new Option(key, key));
    for (const key of DATA_TARGETS) target.add(new Option(key, key));
    family.value = 'U64'; target.value = 'Wasm'; literal.value = DATA_EXAMPLES.U64;
    literal.maxLength = 8192;
    let projection;
    const matrix = document.createElement('table');
    matrix.setAttribute('aria-label', 'Family by target and representation ID');
    const tableHead = matrix.createTHead().insertRow();
    for (const key of ['Family', ...DATA_TARGETS]) {
        const th = document.createElement('th');
        th.scope = 'col'; th.textContent = key; tableHead.append(th);
    }
    const body = matrix.createTBody();
    for (const key of DATA_FAMILIES) {
        const row = body.insertRow();
        const th = document.createElement('th'); th.scope = 'row'; th.textContent = key; row.append(th);
        for (const platform of DATA_TARGETS) {
            const cell = crosswalkCell(key, platform);
            const btn = document.createElement('button');
            btn.type = 'button'; btn.textContent = cell.id;
            btn.title = key + ' · ' + platform + ' · #' + cell.id + ' ' + cell.label + ' · ' + cell.classification;
            btn.setAttribute('aria-label', btn.title);
            btn.dataset.mapping = cell.classification.split('/')[0];
            btn.addEventListener('click', () => {
                family.value = key; target.value = platform; literal.value = DATA_EXAMPLES[key]; update();
            });
            row.insertCell().append(btn);
        }
    }
    $('.ws-matrix div').append(matrix);

    const selectedFamily = () => mode.value === 'auto' ? 'auto' : family.value;
    function update() {
        $('.ws-family-label').textContent = mode.value === 'auto' ? 'Example value' : 'Family';
        const heading = $('.ws-data-cell strong'), info = $('.ws-data-cell span');
        const value = $('.ws-data-cell pre'), note = $('.ws-data-cell small');
        try {
            const data = produceData(literal.value, selectedFamily());
            projection = renderData(data, target.value);
            heading.textContent = data.family + ' · ' + target.value;
            info.textContent = '#' + projection.id + ' ' + projection.label + ' · ' + projection.classification;
            value.textContent = projection.text; note.textContent = projection.note || '';
            action('single').disabled = false;
        } catch (error) {
            projection = undefined;
            heading.textContent = 'Value needs correction';
            info.textContent = error.message; value.textContent = ''; note.textContent = '';
            action('single').disabled = true;
        }
        action('bytes').disabled = !projection?.bytes;
    }
    mode.addEventListener('change', () => {
        if (mode.value === 'explicit' && projection) family.value = projection.family;
        update();
    });
    family.addEventListener('change', () => { literal.value = DATA_EXAMPLES[family.value]; update(); });
    target.addEventListener('change', update);
    literal.addEventListener('input', update);
    action('close').addEventListener('click', () => dialog.close());
    action('single').addEventListener('click', () => {
        const source = dataWidgetSource(literal.value, selectedFamily(), target.value, base.value);
        if (acceptSource(source.title, source)) dialog.close();
    });
    action('all').addEventListener('click', () => {
        const source = crosswalkGenerator(mode.value === 'auto', base.value);
        if (acceptSource('Crosswalk 001 · ' + mode.selectedOptions[0].text, source)) dialog.close();
    });
    action('bytes').addEventListener('click', () => {
        if (!projection?.bytes) return;
        const url = URL.createObjectURL(new Blob([projection.bytes], { type: 'application/octet-stream' }));
        const link = document.createElement('a');
        link.href = url; link.download = typeId(projection.family, target.value, base.value, mode.value === 'auto') + '.bin';
        link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    update();
}
