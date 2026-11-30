import type { Modifier } from '@dnd-kit/core';

/** Erlaubt nur vertikales Ziehen (spart die Abhängigkeit @dnd-kit/modifiers). */
export const restrictToVerticalAxis: Modifier = ({ transform }) => ({ ...transform, x: 0 });
