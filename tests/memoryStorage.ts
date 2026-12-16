const memory = new Map<string, string>();

const storage = {
    getItem(key: string) {
        return memory.get(key) ?? null;
    },
    setItem(key: string, value: string) {
        memory.set(key, value);
    },
    removeItem(key: string) {
        memory.delete(key);
    },
    clear() {
        memory.clear();
    },
};

export function installMemoryStorage() {
    Object.defineProperty(globalThis, 'localStorage', {
        value: storage,
        configurable: true,
        writable: true,
    });
    Object.defineProperty(globalThis, 'window', {
        value: {
            dispatchEvent() {
                return true;
            },
            localStorage: storage,
        },
        configurable: true,
        writable: true,
    });
    storage.clear();
}
