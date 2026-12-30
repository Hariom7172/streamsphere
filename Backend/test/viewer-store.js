export function memoryStore() {
  const rows = new Map();
  return {
    async read(key) { return structuredClone(rows.get(key)); },
    async write(key, value, version) {
      if (rows.get(key)?.version !== version) return false;
      rows.set(key, { value: structuredClone(value), version: (version || 0) + 1 });
      return true;
    },
  };
}
