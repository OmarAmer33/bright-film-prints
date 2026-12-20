import { useId } from "react";

/**
 * Homepage product illustration: several abstract designs nested on one
 * 22-inch-wide film sheet, with a warm hatched tail for extra designs.
 * Static on purpose — animating rows in would imply live nesting, and the
 * builder only calculates on a click. Colours come from brand tokens only.
 * Shapes are deliberately plain geometry: no logos, marks or characters.
 */
export function GangSheetIllustration() {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const titleId = `gsi-title-${uid}`;
  const descId = `gsi-desc-${uid}`;
  const hatchId = `gsi-hatch-${uid}`;

  return (
    <div className="absolute inset-0 flex flex-col items-center gap-2 p-3 sm:gap-3 sm:p-4">
      <div className="min-h-0 w-full flex-1">
        <svg
          viewBox="0 0 156 200"
          role="img"
          aria-labelledby={titleId}
          aria-describedby={descId}
          className="h-full w-full"
        >
          <title id={titleId}>Several designs on a gang sheet</title>
          <desc id={descId}>
            Illustration of film 22 inches wide, holding several abstract designs. The warm shaded tail
            has room for 6 more of the small rectangular designs at no extra cost. The layout is
            illustrative and not to scale; spare capacity depends on your order.
          </desc>
          <defs>
            <pattern id={hatchId} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="6" className="stroke-gold" strokeOpacity="0.55" strokeWidth="1.5" />
            </pattern>
          </defs>

          {/* Width dimension rule */}
          <g className="stroke-ink" strokeWidth="1" fill="none">
            <line x1="8" y1="12" x2="45" y2="12" />
            <line x1="111" y1="12" x2="148" y2="12" />
            <line x1="8" y1="7" x2="8" y2="17" />
            <line x1="148" y1="7" x2="148" y2="17" />
          </g>
          <text x="78" y="16" textAnchor="middle" className="fill-ink font-sans" fontSize="12" fontWeight="600">
            22 inches
          </text>

          {/* Film sheet */}
          <rect
            x="8"
            y="24"
            width="140"
            height="172"
            rx="2"
            className="fill-paper stroke-line"
            strokeWidth="1"
            style={{ filter: "drop-shadow(0 6px 10px color-mix(in oklab, var(--ember) 16%, transparent))" }}
          />

          {/* Row 1 */}
          <circle cx="33" cy="49" r="17" className="fill-ember" />
          <rect x="56" y="32" width="58" height="15" rx="4" className="fill-gold" />
          <rect x="56" y="51" width="58" height="15" rx="4" className="fill-gold" />
          {/* Row 2 */}
          <rect x="16" y="72" width="86" height="28" rx="7" className="fill-sun" />
          <circle cx="121" cy="86" r="13" className="fill-ink" />
          {/* Row 3 */}
          <rect x="16" y="106" width="12" height="20" rx="3" className="fill-ember" />
          <rect x="32" y="106" width="12" height="20" rx="3" className="fill-ember" />
          <rect x="50" y="106" width="90" height="20" rx="6" className="fill-gold" />
          {/* Row 4 */}
          <rect x="16" y="132" width="30" height="14" rx="4" className="fill-ink" />
          <circle cx="60" cy="139" r="7" className="fill-sun" />
          <circle cx="78" cy="139" r="7" className="fill-sun" />

          {/* Extra-capacity caption, derived from the row 4 ink block (30 × 14):
              the existing 8-unit side margins leave 124 units, so three blocks
              plus two 6-unit gaps fit (102), while four need 138. Two rows plus
              one gap take 34 of the tail's 42.5 units; three rows need 54.
              Keep this label synced with the reference shape and tail geometry. */}
          <rect x="8.5" y="153" width="139" height="42.5" className="fill-gold/10" />
          <rect x="8.5" y="153" width="139" height="42.5" fill={`url(#${hatchId})`} />
          <line x1="8" y1="153" x2="148" y2="153" className="stroke-ink" strokeWidth="1" strokeDasharray="4 3" />
          <text x="78" y="171" textAnchor="middle" className="fill-ink font-sans" fontSize="12.5" fontWeight="600">
            <tspan x="78">Room for 6 more</tspan>
            <tspan x="78" dy="16">at no extra cost</tspan>
          </text>
        </svg>
      </div>
      <p className="shrink-0 text-center font-display text-xs font-extrabold leading-snug text-ink sm:text-sm">
        Several designs. One sheet.
      </p>
    </div>
  );
}
