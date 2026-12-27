import { useEffect, useState, type ComponentProps } from "react";
import { UI } from "./index";
import { valid, type Release } from "./model";
export * from "./index";
export * from "./model";
export * from "./design";
export function Prism({
  endpoint,
  onFailure,
  ...props
}: Omit<ComponentProps<typeof UI>, "lib"> & {
  endpoint: string;
  onFailure?: (e: unknown) => void;
}) {
  const [data, set] = useState<{ endpoint: string; release: Release }>();
  useEffect(() => {
    let stopped = false,
      handle: number;
    async function sync() {
      try {
        const r = await fetch(endpoint, { signal: AbortSignal.timeout(5000) });
        const release = await r.json();
        if (!r.ok || !valid(release?.lib)) throw Error("Invalid Prism release");
        if (!stopped) set({ endpoint, release });
      } catch (e) {
        if (!stopped) onFailure?.(e);
      } finally {
        if (!stopped) handle = window.setTimeout(sync, 2500);
      }
    }
    sync();
    return () => {
      stopped = true;
      clearTimeout(handle);
    };
  }, [endpoint]);
  return data?.endpoint === endpoint && data.release.lib[props.name] ? (
    <UI {...props} lib={data.release.lib} />
  ) : null;
}
