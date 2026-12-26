import { POINTS, PointKind } from "../WorldMap";

export function Badge({ kind }: { kind: PointKind }) {
  return (
    <span className="badge" style={{ background: POINTS[kind].color }} aria-hidden="true">
      <svg viewBox="0 0 24 24" dangerouslySetInnerHTML={{ __html: POINTS[kind].symbol }} />
    </span>
  );
}
