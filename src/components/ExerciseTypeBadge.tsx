import { ExerciseType, EXERCISE_TYPE_COLORS, EXERCISE_TYPE_LABELS } from "@/types";
import clsx from "clsx";

export default function ExerciseTypeBadge({ type, small }: { type: ExerciseType; small?: boolean }) {
  const c = EXERCISE_TYPE_COLORS[type];
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1 rounded-full font-medium",
        c.bg,
        c.text,
        small ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-xs"
      )}
    >
      <span className={clsx("h-1.5 w-1.5 rounded-full", c.dot)} />
      {EXERCISE_TYPE_LABELS[type]}
    </span>
  );
}
