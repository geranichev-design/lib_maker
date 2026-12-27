import { useId } from "react";
import type { LucideIcon } from "lucide-react";

export function Mark() {
  return (
    <svg viewBox="0 0 36 32" fill="currentColor" aria-hidden="true">
      <path d="M17 1 0 31h6L20 6zm4 7L8 31h6l10-18zm4 7-9 16h6l6-11z" />
      <path d="M29 22l-5 9h10z" fill="var(--signal)" />
    </svg>
  );
}

// Axonometric view of the selected component, with the resolved radius.
export function Drawing({
  Icon,
  radius,
}: {
  Icon: LucideIcon;
  radius: number;
}) {
  const uid = useId();
  return (
    <svg
      className="drawing"
      viewBox="0 0 306 148"
      fill="none"
      stroke="currentColor"
      strokeWidth=".85"
      aria-hidden="true"
    >
      <defs>
        <pattern id={uid} width="4" height="4" patternUnits="userSpaceOnUse">
          <path d="M0 4 4 0" strokeWidth=".55" stroke="#777" />
        </pattern>
        <rect
          id={uid + "-plate"}
          x="-62"
          y="-32"
          width="124"
          height="64"
          rx={Math.min(32, radius)}
        />
      </defs>
      <g stroke="#90908c" strokeWidth=".55">
        <path
          d="M12 88h279M141 0v148M28 68l210 61M38 131l204-66"
          strokeDasharray="7 3 1 3"
        />
        <ellipse cx="141" cy="88" rx="104" ry="36" strokeDasharray="2 3" />
        <path
          d="M47 84v8m-4-4h8m182 0h8m-4-4v8M65 34v83m152-86v79M114 9v62m54 1v69"
          strokeDasharray="3 2"
        />
      </g>
      {[99, 72, 43].map((y, i) => (
        <g key={y} transform={"matrix(.84 -.31 .74 .42 141 " + y + ")"}>
          <use
            href={"#" + uid + "-plate"}
            transform="translate(-5 6)"
            fill={i === 1 ? "#353631" : "#e0dfd9"}
          />
          <use
            href={"#" + uid + "-plate"}
            fill={i === 0 ? "url(#" + uid + ")" : "#fafaf7"}
            strokeWidth="1.25"
          />
          {i === 2 ? (
            <g transform="translate(-15 -15) scale(1.25)">
              <Icon strokeWidth={1.25} />
            </g>
          ) : (
            <rect
              x="-54"
              y="-25"
              width="108"
              height="50"
              rx="6"
              strokeDasharray="3 3"
            />
          )}
        </g>
      ))}
      <g stroke="#666761" strokeWidth=".75">
        <path d="M189 30h36l14-14h40M92 52H63L45 34H14M191 107h28l19 19h38" />
        <circle cx="15" cy="34" r="2.4" fill="#fff" />
        <circle cx="276" cy="126" r="2.4" fill="#fff" />
      </g>
      <g fill="var(--signal)" stroke="none">
        <circle cx="189" cy="30" r="2.5" />
        <circle cx="92" cy="52" r="2.5" />
        <circle cx="191" cy="107" r="2.5" />
      </g>
      <text
        x="241"
        y="12"
        stroke="none"
        fill="currentColor"
        fontSize="11"
        fontFamily="monospace"
      >
        R {radius}
      </text>
    </svg>
  );
}
