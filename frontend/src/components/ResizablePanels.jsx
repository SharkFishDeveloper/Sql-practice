import { useRef, useState, useCallback, useEffect } from "react";

// ─── Constants ────────────────────────────────────────────────────────────────
const MIN_PCT   = 8;   // minimum panel width as % of container
const HANDLE_PX = 5;   // drag handle width in px

// ─── Drag Handle ─────────────────────────────────────────────────────────────
function DragHandle({ onDrag, cursor = "col-resize" }) {
  const dragging = useRef(false);
  const last     = useRef(0);

  function onPointerDown(e) {
    e.preventDefault();
    dragging.current = true;
    last.current     = e.clientX;
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e) {
    if (!dragging.current) return;
    const delta = e.clientX - last.current;
    last.current = e.clientX;
    onDrag(delta);
  }

  function onPointerUp() {
    dragging.current = false;
  }

  return (
    <div
      className="drag-handle"
      style={{ cursor }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      title="Drag to resize"
    />
  );
}

// ─── Collapse Button ──────────────────────────────────────────────────────────
function CollapseBtn({ collapsed, direction, onClick, title }) {
  // Arrow direction: "left"/"right" for horizontal panels
  const arrow = collapsed
    ? (direction === "left"  ? "›" : "‹")
    : (direction === "left"  ? "‹" : "›");

  return (
    <button className="collapse-btn" onClick={onClick} title={title}>
      {arrow}
    </button>
  );
}

// ─── ResizablePanels ─────────────────────────────────────────────────────────
// Renders three horizontal panels (left | center | right) separated by
// draggable handles. Each panel can be collapsed to a thin strip with a
// toggle arrow that restores it to its last width.
//
// Props:
//   left        — ReactNode
//   center      — ReactNode
//   right       — ReactNode
//   leftLabel   — string (shown when collapsed)
//   centerLabel — string
//   rightLabel  — string
//   defaultSizes — [leftPct, centerPct, rightPct] (must sum ≤ 100)
export default function ResizablePanels({
  left,
  center,
  right,
  leftLabel   = "Panel",
  centerLabel = "Panel",
  rightLabel  = "Panel",
  defaultSizes = [25, 45, 30],
}) {
  // sizes[0..2] = widths in %. They must sum to 100 at all times.
  const [sizes, setSizes]       = useState(defaultSizes);
  // collapsed[i] = true means that panel is hidden (width collapsed to ~0)
  const [collapsed, setCollapsed] = useState([false, false, false]);
  // savedSizes holds the pre-collapse widths so we can restore them
  const savedSizes = useRef([...defaultSizes]);
  const containerRef = useRef(null);

  // Re-layout when a panel is collapsed/expanded so sizes always sum to 100
  // We redistribute the hidden panel's space to its neighbour.
  function collapsePanel(index) {
    setCollapsed((prev) => {
      const next = [...prev];
      next[index] = true;
      return next;
    });
    setSizes((prev) => {
      savedSizes.current = [...prev];
      const next = [...prev];
      const stolen = next[index] - MIN_PCT;
      next[index]  = MIN_PCT;
      // Give space to whichever neighbour is not also collapsed
      const neighbour = index === 0 ? 1 : index === 2 ? 1 : 2;
      next[neighbour] += stolen;
      return next;
    });
  }

  function expandPanel(index) {
    setCollapsed((prev) => {
      const next = [...prev];
      next[index] = false;
      return next;
    });
    setSizes((prev) => {
      const restore  = savedSizes.current[index];
      const next     = [...prev];
      const neighbour = index === 0 ? 1 : index === 2 ? 1 : 2;
      const available = next[neighbour] - MIN_PCT;
      const give      = Math.min(restore - MIN_PCT, available);
      next[index]     = next[index] + give;
      next[neighbour] = next[neighbour] - give;
      return next;
    });
  }

  // Convert a pixel delta to a percentage delta relative to container width
  function pxToPct(px) {
    const w = containerRef.current?.offsetWidth || 1;
    return (px / w) * 100;
  }

  // Handle drag between panel 0 and 1
  const dragLeft = useCallback((deltaPx) => {
    const deltaPct = pxToPct(deltaPx);
    setSizes((prev) => {
      const [a, b, c] = prev;
      const newA = Math.max(MIN_PCT, Math.min(a + deltaPct, a + b - MIN_PCT));
      const newB = a + b - newA;
      return [newA, newB, c];
    });
  }, []);

  // Handle drag between panel 1 and 2
  const dragRight = useCallback((deltaPx) => {
    const deltaPct = pxToPct(deltaPx);
    setSizes((prev) => {
      const [a, b, c] = prev;
      const newB = Math.max(MIN_PCT, Math.min(b + deltaPct, b + c - MIN_PCT));
      const newC = b + c - newB;
      return [a, newB, newC];
    });
  }, []);

  const panels = [
    { label: leftLabel,   content: left,   direction: "left"  },
    { label: centerLabel, content: center, direction: "right" },
    { label: rightLabel,  content: right,  direction: "right" },
  ];

  return (
    <div className="resizable-container" ref={containerRef}>
      {panels.map((panel, i) => (
        <div key={i} style={{ display: "flex", height: "100%", flex: "none", width: `calc(${sizes[i]}% - ${HANDLE_PX}px)` }}>
          {/* Panel itself */}
          <div
            className={`resizable-panel ${collapsed[i] ? "panel-collapsed" : ""}`}
            style={{ width: "100%", overflow: "hidden" }}
          >
            {/* Panel header strip (always visible) */}
            <div className="resizable-panel-header">
              {!collapsed[i] && (
                <span className="panel-label">{panel.label}</span>
              )}
              <CollapseBtn
                collapsed={collapsed[i]}
                direction={i === 2 ? "right" : "left"}
                onClick={() =>
                  collapsed[i] ? expandPanel(i) : collapsePanel(i)
                }
                title={collapsed[i] ? `Expand ${panel.label}` : `Collapse ${panel.label}`}
              />
              {collapsed[i] && (
                <span className="panel-label-vertical">{panel.label}</span>
              )}
            </div>
            {/* Panel content */}
            {!collapsed[i] && (
              <div className="resizable-panel-body">{panel.content}</div>
            )}
          </div>

          {/* Drag handle after panels 0 and 1 */}
          {i < 2 && (
            <DragHandle onDrag={i === 0 ? dragLeft : dragRight} />
          )}
        </div>
      ))}
    </div>
  );
}