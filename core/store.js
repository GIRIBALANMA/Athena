/**
 * MapStore: caches UIMaps by (urlPattern + domHash).
 * Simple LRU with a max size, since real sites will produce many maps
 * (one per distinct page structure) and memory must be bounded.
 */
class MapStore {
  constructor(maxSize = 100) {
    this.maxSize = maxSize;
    this.store = new Map(); // key -> UIMap
  }

  key(urlPattern, domHash) {
    return `${urlPattern}::${domHash}`;
  }

  get(urlPattern, domHash) {
    const k = this.key(urlPattern, domHash);
    if (!this.store.has(k)) return null;
    const val = this.store.get(k);
    // refresh recency (delete + re-set moves it to the end in Map iteration order)
    this.store.delete(k);
    this.store.set(k, val);
    return val;
  }

  set(urlPattern, domHash, uiMap) {
    const k = this.key(urlPattern, domHash);
    if (this.store.has(k)) this.store.delete(k);
    this.store.set(k, uiMap);
    if (this.store.size > this.maxSize) {
      const oldestKey = this.store.keys().next().value;
      this.store.delete(oldestKey);
    }
  }

  has(urlPattern, domHash) {
    return this.store.has(this.key(urlPattern, domHash));
  }

  size() {
    return this.store.size;
  }
}

module.exports = { MapStore };
