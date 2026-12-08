import { useStore } from "../store/createStore";
import { flashStore } from "../ui/flash";

/** The passing message from `flash()`. Draws nothing when there is none. */
export function Flash() {
  const text = useStore(flashStore, (s) => s.text);
  if (!text) return null;
  return (
    <div className="ve-flash" role="status" aria-live="polite" data-testid="flash">
      {text}
    </div>
  );
}
