import { generateCombinations } from './charset.js';

// A newer request supersedes pending work. Only the active job can report a
// result, even if a cancelled job resumes after the replacement has started.
let active = null;

self.addEventListener('message', async ({ data }) => {
    if (data?.type === 'cancel') {
        active?.abort();
        return;
    }
    if (data?.type !== 'generate') return;
    active?.abort();
    const controller = new AbortController();
    active = controller;
    try {
        const result = await generateCombinations(data.width, {
            signal: controller.signal,
            onProgress(progress) {
                self.postMessage({ type: 'progress', ...progress });
            },
        });
        if (active === controller) self.postMessage({ type: 'done', ...result });
    } catch (error) {
        if (active === controller) {
            self.postMessage(controller.signal.aborted
                ? { type: 'cancelled' }
                : { type: 'error', message: error.message });
        }
    } finally {
        if (active === controller) active = null;
    }
});
