import { workspaceStore } from './workspace-store.js';

// Application-facing file service. Bundled records are read-only. Each origin has
// a private IndexedDB workspace with atomic create-only writes.
const catalog = JSON.parse(document.getElementById('record-catalog').textContent);
const transact = workspaceStore('semantic-integer-os', 'files', 'name');

export const files = {
    async list(collection) {
        if (collection === 'library') return catalog.slice();
        if (collection !== 'workspace') throw new Error('Unknown file collection.');
        return transact('readonly', store => store.getAllKeys());
    },

    async read(collection, name) {
        if (collection === 'library' && catalog.includes(name)) {
            const url = new URL('../records/' + encodeURIComponent(name), import.meta.url);
            const response = await fetch(url);
            if (!response.ok) throw new Error('Could not read the bundled record.');
            return response.text();
        }
        if (collection !== 'workspace') throw new Error('Unknown record.');
        const file = await transact('readonly', store => store.get(name));
        if (!file) throw new Error('This file no longer exists.');
        return file.content;
    },

    async save(name, content) {
        if (typeof name !== 'string' || !name.trim() || name.length > 180 ||
            /[<>:"/\\|?*\x00-\x1f]/u.test(name) || /[. ]$/u.test(name) || name !== name.trim()) {
            throw new Error('Use a filename of up to 180 characters without path separators or trailing spaces or dots.');
        }
        if (typeof content !== 'string') throw new Error('File contents must be text.');
        try {
            await transact('readwrite', store => store.add({name, content}));
        } catch (error) {
            if (error.name === 'ConstraintError') throw new Error('A file with that name already exists. Choose another filename.');
            throw error;
        }
        return name;
    }
};
