import { describe, expect, it } from "vitest";
import "@/lib/browser-polyfills";

describe("browser-polyfills", () => {
  it("supports Array.prototype.at and findLast/findLastIndex", () => {
    const items = [10, 20, 30, 40];
    const proto = Array.prototype as unknown as {
      at: (idx: number) => number | undefined;
      findLast: (pred: (x: number) => boolean) => number | undefined;
      findLastIndex: (pred: (x: number) => boolean) => number;
    };
    expect(proto.at.call(items, -1)).toBe(40);
    expect(proto.at.call(items, 1)).toBe(20);
    expect(proto.findLast.call(items, (x) => x < 35)).toBe(30);
    expect(proto.findLastIndex.call(items, (x) => x < 35)).toBe(2);

    const hasOwn = (Object as unknown as { hasOwn: (o: object, p: PropertyKey) => boolean }).hasOwn;
    expect(hasOwn({ a: 1 }, "a")).toBe(true);
    expect(hasOwn({ a: 1 }, "b")).toBe(false);
  });
});
