import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { Icon, ICONS } from "./Icon";

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return sources(p);
    return /\.tsx?$/.test(n) && !/\.test\./.test(n) ? [p] : [];
  });
}

describe("Icon", () => {
  it("renders an inline svg sized to the surrounding text", () => {
    const { container } = render(<Icon name="check_circle" className="text-[18px]" />);
    const svg = container.querySelector("svg")!;
    expect(svg.getAttribute("width")).toBe("1em");
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(svg.getAttribute("class")).toContain("text-[18px]");
  });

  it("is announced when given a label", () => {
    const { getByRole } = render(<Icon name="warning" aria-label="Low stock" />);
    expect(getByRole("img", { name: "Low stock" })).toBeTruthy();
  });

  it("has a mapping for every literal icon name used in the app", () => {
    const names = new Set<string>();
    for (const f of sources(join(__dirname, "..", ".."))) {
      const s = readFileSync(f, "utf8");
      for (const re of [/<Icon name="([a-z0-9_]+)"/g, /icon=\{?"([a-z0-9_]+)"/g, /icon: *"([a-z0-9_]+)"/g]) {
        for (const m of s.matchAll(re)) names.add(m[1]);
      }
    }
    expect(names.size).toBeGreaterThan(50);
    expect([...names].filter((n) => !ICONS[n])).toEqual([]);
  });
});
