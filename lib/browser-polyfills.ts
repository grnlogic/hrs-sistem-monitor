/**
 * Defensive polyfills for older browsers (e.g., Windows 7/8 Chrome <= 109 or Chrome 87-96).
 * Only defines methods when missing natively.
 */
if (typeof window !== "undefined") {
  const arrayProto = Array.prototype as unknown as Record<string, unknown>;

  if (typeof arrayProto.at !== "function") {
    Object.defineProperty(Array.prototype, "at", {
      configurable: true,
      writable: true,
      value: function <T>(this: T[], index: number): T | undefined {
        const len = this.length >>> 0;
        const n = Math.trunc(index) || 0;
        const k = n >= 0 ? n : len + n;
        if (k < 0 || k >= len) return undefined;
        return this[k];
      },
    });
  }

  if (typeof arrayProto.findLast !== "function") {
    Object.defineProperty(Array.prototype, "findLast", {
      configurable: true,
      writable: true,
      value: function <T>(
        this: T[],
        predicate: (value: T, index: number, obj: T[]) => boolean,
        thisArg?: unknown
      ): T | undefined {
        for (let i = this.length - 1; i >= 0; i--) {
          if (predicate.call(thisArg, this[i], i, this)) {
            return this[i];
          }
        }
        return undefined;
      },
    });
  }

  if (typeof arrayProto.findLastIndex !== "function") {
    Object.defineProperty(Array.prototype, "findLastIndex", {
      configurable: true,
      writable: true,
      value: function <T>(
        this: T[],
        predicate: (value: T, index: number, obj: T[]) => boolean,
        thisArg?: unknown
      ): number {
        for (let i = this.length - 1; i >= 0; i--) {
          if (predicate.call(thisArg, this[i], i, this)) {
            return i;
          }
        }
        return -1;
      },
    });
  }

  if (typeof (Object as unknown as Record<string, unknown>).hasOwn !== "function") {
    Object.defineProperty(Object, "hasOwn", {
      configurable: true,
      writable: true,
      value: function (obj: object, prop: PropertyKey): boolean {
        return Object.prototype.hasOwnProperty.call(Object(obj), prop);
      },
    });
  }
}

export {};
