export type DiffType = "added" | "removed" | "changed" | "unchanged";

export interface DiffEntry {
  path: string;
  type: DiffType;
  left?: unknown;
  right?: unknown;
}

export function diffObjects(
  left: unknown,
  right: unknown,
  path = ""
): DiffEntry[] {
  const results: DiffEntry[] = [];

  if (left === right) {
    results.push({ path: path || "(root)", type: "unchanged", left, right });
    return results;
  }

  if (
    typeof left !== typeof right ||
    left === null ||
    right === null ||
    typeof left !== "object" ||
    typeof right !== "object"
  ) {
    if (left !== undefined && right === undefined) {
      results.push({ path, type: "removed", left });
    } else if (left === undefined && right !== undefined) {
      results.push({ path, type: "added", right });
    } else {
      results.push({ path: path || "(root)", type: "changed", left, right });
    }
    return results;
  }

  const leftObj = left as Record<string, unknown>;
  const rightObj = right as Record<string, unknown>;
  const allKeys = new Set([
    ...Object.keys(leftObj),
    ...Object.keys(rightObj),
  ]);

  for (const key of allKeys) {
    const childPath = path ? `${path}.${key}` : key;
    if (!(key in leftObj)) {
      results.push({ path: childPath, type: "added", right: rightObj[key] });
    } else if (!(key in rightObj)) {
      results.push({ path: childPath, type: "removed", left: leftObj[key] });
    } else if (
      typeof leftObj[key] === "object" &&
      leftObj[key] !== null &&
      typeof rightObj[key] === "object" &&
      rightObj[key] !== null
    ) {
      results.push(...diffObjects(leftObj[key], rightObj[key], childPath));
    } else if (leftObj[key] !== rightObj[key]) {
      results.push({
        path: childPath,
        type: "changed",
        left: leftObj[key],
        right: rightObj[key],
      });
    }
  }

  return results;
}
