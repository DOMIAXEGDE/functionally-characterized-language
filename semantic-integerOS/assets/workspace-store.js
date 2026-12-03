// The file workspace and deployed applications use separate versioned databases.
export function workspaceStore(databaseName, storeName, keyPath) {
    let connection;

    function database() {
        if (!connection) {
            connection = new Promise((resolve, reject) => {
                const request = indexedDB.open(databaseName, 1);
                let blocked = false;
                request.onupgradeneeded = () => request.result.createObjectStore(storeName, { keyPath });
                request.onerror = () => reject(request.error);
                request.onblocked = () => {
                    blocked = true;
                    reject(new Error('Close other tabs using this workspace and retry.'));
                };
                request.onsuccess = () => {
                    const db = request.result;
                    if (blocked) {
                        db.close();
                        return;
                    }
                    db.onversionchange = () => {
                        db.close();
                        connection = undefined;
                    };
                    resolve(db);
                };
            }).catch(error => {
                connection = undefined;
                throw error;
            });
        }
        return connection;
    }

    return async function transact(mode, operation) {
        const db = await database();
        return new Promise((resolve, reject) => {
            const transaction = db.transaction(storeName, mode);
            const request = operation(transaction.objectStore(storeName));
            transaction.oncomplete = () => resolve(request.result);
            transaction.onabort = () => reject(transaction.error || new Error('Workspace operation was interrupted.'));
        });
    };
}
