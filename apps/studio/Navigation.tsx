import {
  Box,
  LayoutDashboard,
  Layers,
  LetterText,
  Type,
  Shapes,
  SlidersHorizontal,
} from "lucide-react";
import "./navigation.css";

const destinations = {
  Компоненти: Box,
  Полотно: LayoutDashboard,
  Токени: Layers,
  Типографіка: LetterText,
  Шрифти: Type,
  Іконки: Shapes,
  Система: SlidersHorizontal,
};
export type Destination = keyof typeof destinations;

export function Navigation({
  current,
  navigate,
}: {
  current: Destination;
  navigate: (page: Destination) => void;
}) {
  return (
    <nav className="primaryNav" aria-label="Розділи бібліотеки">
      {(Object.keys(destinations) as Destination[]).map((label) => {
        const Icon = destinations[label];
        return (
          <button
            key={label}
            aria-label={label}
            title={label}
            aria-current={current === label ? "page" : undefined}
            onClick={(e) => {
              e.currentTarget.scrollIntoView({
                block: "nearest",
                inline: "nearest",
              });
              if (current !== label) navigate(label);
            }}
          >
            <Icon aria-hidden />
            {label}
          </button>
        );
      })}
    </nav>
  );
}
