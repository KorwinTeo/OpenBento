import {
  SIZE_SPANS,
  type CardSize,
  type GridPosition,
  type WidgetInstance,
} from '../../sdk';

const DESKTOP_COLS = 4;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function rectsOverlap(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

function toRect(item: WidgetInstance, pos: GridPosition, size: CardSize = item.size): Rect {
  const span = SIZE_SPANS[size];
  return {
    x: pos.x,
    y: pos.y,
    w: span.x,
    h: span.y,
  };
}

function clampPos(pos: GridPosition, size: CardSize): GridPosition {
  const span = SIZE_SPANS[size];
  return {
    x: Math.max(1, Math.min(pos.x, DESKTOP_COLS - span.x + 1)),
    y: Math.max(1, pos.y),
  };
}

function isFreeAt(rect: Rect, occupied: Rect[]): boolean {
  return occupied.every((other) => !rectsOverlap(rect, other));
}

function findFirstFreePosition(size: CardSize, occupied: Rect[], startY = 1): GridPosition {
  const span = SIZE_SPANS[size];
  for (let y = startY; y < startY + 200; y++) {
    for (let x = 1; x <= DESKTOP_COLS - span.x + 1; x++) {
      const candidate: Rect = { x, y, w: span.x, h: span.y };
      if (isFreeAt(candidate, occupied)) {
        return { x, y };
      }
    }
  }
  return { x: 1, y: startY + 200 };
}

/**
 * Ensures every item in a section has explicit 1-indexed (x, y) desktop coordinates
 * without altering items that already have valid non-overlapping positions.
 */
export function normalizeSectionPositions(items: WidgetInstance[]): WidgetInstance[] {
  const occupied: Rect[] = [];
  const result: WidgetInstance[] = new Array(items.length);

  // First pass: lock explicitly positioned items
  items.forEach((item, index) => {
    if (item.position) {
      const clamped = clampPos(item.position, item.size);
      const rect = toRect(item, clamped);
      if (isFreeAt(rect, occupied)) {
        occupied.push(rect);
        result[index] = { ...item, position: clamped };
      }
    }
  });

  // Second pass: place unpositioned (or conflicting) items cleanly in reading order
  items.forEach((item, index) => {
    if (!result[index]) {
      const pos = findFirstFreePosition(item.size, occupied, 1);
      occupied.push(toRect(item, pos));
      result[index] = { ...item, position: pos };
    }
  });

  return result;
}

/**
 * Vertical gravity compaction: keeps each widget in its column (`x`) while pulling
 * lower cards upward to fill vacated vertical gaps (classic Bento.me behavior).
 */
export function compactSectionVertically(items: WidgetInstance[]): WidgetInstance[] {
  const normalized = normalizeSectionPositions(items);
  const sorted = [...normalized].sort((a, b) => {
    const ay = a.position?.y ?? 1;
    const by = b.position?.y ?? 1;
    if (ay !== by) return ay - by;
    return (a.position?.x ?? 1) - (b.position?.x ?? 1);
  });

  const occupied: Rect[] = [];
  const compacted = new Map<string, WidgetInstance>();

  for (const item of sorted) {
    let pos = clampPos(item.position!, item.size);
    while (pos.y > 1) {
      const candidatePos: GridPosition = { x: pos.x, y: pos.y - 1 };
      if (isFreeAt(toRect(item, candidatePos), occupied)) {
        pos = candidatePos;
      } else {
        break;
      }
    }
    occupied.push(toRect(item, pos));
    compacted.set(item.id, { ...item, position: pos });
  }

  return normalized.map((item) => compacted.get(item.id) ?? item);
}

export function getSectionRowCount(items: WidgetInstance[]): number {
  let maxRow = 1;
  for (const item of items) {
    if (!item.position) continue;
    const span = SIZE_SPANS[item.size];
    maxRow = Math.max(maxRow, item.position.y + span.y - 1);
  }
  return maxRow;
}

/**
 * Moves or resizes a single widget to `nextPos` / `nextSize`:
 * - Cleanly swaps when dropping a card directly onto a single identical-size neighbor.
 * - Otherwise pushes colliding items downward deterministically.
 * - Always compacts vertically so lower cards rise smoothly into vacated gaps.
 */
export function placeItemWithCollision(
  items: WidgetInstance[],
  itemId: string,
  nextPos: GridPosition,
  nextSize?: CardSize,
): WidgetInstance[] {
  const normalized = normalizeSectionPositions(items);
  const targetIndex = normalized.findIndex((item) => item.id === itemId);
  if (targetIndex === -1) return normalized;

  const target = normalized[targetIndex];
  const resolvedSize = nextSize ?? target.size;
  const clampedPos = clampPos(nextPos, resolvedSize);
  const oldPos = target.position!;
  const isMovingOnly = !nextSize || nextSize === target.size;

  const targetRect = toRect(target, clampedPos, resolvedSize);
  const others = normalized.filter((item) => item.id !== itemId);
  const colliding = others.filter((other) =>
    rectsOverlap(targetRect, toRect(other, other.position!)),
  );

  // If moving onto a single identical-size card, swap cleanly
  if (
    isMovingOnly &&
    colliding.length === 1 &&
    colliding[0].size === target.size
  ) {
    const partner = colliding[0];
    const swapped = normalized.map((item) => {
      if (item.id === target.id) {
        return { ...item, size: resolvedSize, position: clampedPos };
      }
      if (item.id === partner.id) {
        return { ...item, position: { ...oldPos } };
      }
      return item;
    });
    return compactSectionVertically(swapped);
  }

  // Place target at its new footprint and push any intersecting items downward
  const placed = new Map<string, WidgetInstance>();
  placed.set(target.id, { ...target, size: resolvedSize, position: clampedPos });

  const sortedOthers = [...others].sort((a, b) => {
    const ay = a.position?.y ?? 1;
    const by = b.position?.y ?? 1;
    if (ay !== by) return ay - by;
    return (a.position?.x ?? 1) - (b.position?.x ?? 1);
  });

  const occupied: Rect[] = [targetRect];

  for (const other of sortedOthers) {
    let pos = clampPos(other.position!, other.size);
    let rect = toRect(other, pos);
    let guard = 0;

    while (!isFreeAt(rect, occupied) && guard < 200) {
      pos = { x: pos.x, y: pos.y + 1 };
      rect = toRect(other, pos);
      guard += 1;
    }

    occupied.push(rect);
    placed.set(other.id, { ...other, position: pos });
  }

  return compactSectionVertically(
    normalized.map((item) => placed.get(item.id) ?? item),
  );
}
