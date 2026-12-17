import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  Download,
  GitBranch,
  GitFork,
  Image as ImageIcon,
  LayoutGrid,
  Orbit,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type {
  MindMapData,
  MindMapLayout,
  MindMapThemeId,
} from "../types/study";

interface MindMapViewerProps {
  data: MindMapData;
}

interface BranchColors {
  stroke: string;
  fill: string;
  badge: string;
}

interface MindMapThemeConfig {
  id: MindMapThemeId;
  label: string;
  swatch: string;
  bg: string;
  rootStops: [string, string, string];
  palettes: BranchColors[];
}

const MINDMAP_THEMES: Record<MindMapThemeId, MindMapThemeConfig> = {
  cyber: {
    id: "cyber",
    label: "Cyber Blue",
    swatch: "#06B6D4",
    bg: "#0B0F19",
    rootStops: ["#06B6D4", "#3B82F6", "#6366F1"],
    palettes: [
      { stroke: "#06B6D4", fill: "#083344", badge: "#22D3EE" },
      { stroke: "#3B82F6", fill: "#172554", badge: "#60A5FA" },
      { stroke: "#6366F1", fill: "#1E1B4B", badge: "#818CF8" },
      { stroke: "#10B981", fill: "#022C22", badge: "#34D399" },
      { stroke: "#F59E0B", fill: "#451A03", badge: "#FBBF24" },
      { stroke: "#EC4899", fill: "#500724", badge: "#F472B6" },
    ],
  },
  emerald: {
    id: "emerald",
    label: "Emerald",
    swatch: "#10B981",
    bg: "#071318",
    rootStops: ["#10B981", "#06B6D4", "#0284C7"],
    palettes: [
      { stroke: "#10B981", fill: "#022C22", badge: "#34D399" },
      { stroke: "#06B6D4", fill: "#083344", badge: "#22D3EE" },
      { stroke: "#14B8A6", fill: "#042F2E", badge: "#2DD4BF" },
      { stroke: "#3B82F6", fill: "#172554", badge: "#60A5FA" },
      { stroke: "#84CC16", fill: "#1A2E05", badge: "#A3E635" },
      { stroke: "#0EA5E9", fill: "#082F49", badge: "#38BDF8" },
    ],
  },
  sunset: {
    id: "sunset",
    label: "Sunset",
    swatch: "#F59E0B",
    bg: "#120D18",
    rootStops: ["#F59E0B", "#EC4899", "#8B5CF6"],
    palettes: [
      { stroke: "#F59E0B", fill: "#451A03", badge: "#FBBF24" },
      { stroke: "#EC4899", fill: "#500724", badge: "#F472B6" },
      { stroke: "#F97316", fill: "#431407", badge: "#FB923C" },
      { stroke: "#A855F7", fill: "#3B0764", badge: "#C084FC" },
      { stroke: "#14B8A6", fill: "#042F2E", badge: "#2DD4BF" },
      { stroke: "#F43F5E", fill: "#4C0519", badge: "#FB7185" },
    ],
  },
  royal: {
    id: "royal",
    label: "Royal Violet",
    swatch: "#8B5CF6",
    bg: "#0D0F1C",
    rootStops: ["#8B5CF6", "#6366F1", "#06B6D4"],
    palettes: [
      { stroke: "#8B5CF6", fill: "#2E1065", badge: "#A78BFA" },
      { stroke: "#6366F1", fill: "#1E1B4B", badge: "#818CF8" },
      { stroke: "#EC4899", fill: "#500724", badge: "#F472B6" },
      { stroke: "#06B6D4", fill: "#083344", badge: "#22D3EE" },
      { stroke: "#3B82F6", fill: "#172554", badge: "#60A5FA" },
      { stroke: "#10B981", fill: "#022C22", badge: "#34D399" },
    ],
  },
};

const LAYOUT_OPTIONS: {
  id: MindMapLayout;
  label: string;
  icon: React.ReactNode;
}[] = [
  { id: "radial", label: "Radial", icon: <Orbit className="w-3.5 h-3.5" /> },
  { id: "topdown", label: "Flowchart", icon: <GitBranch className="w-3.5 h-3.5" /> },
  { id: "horizontal", label: "Tree", icon: <GitFork className="w-3.5 h-3.5" /> },
  { id: "grid", label: "Cards", icon: <LayoutGrid className="w-3.5 h-3.5" /> },
];

const LAYOUT_LIST: MindMapLayout[] = ["radial", "topdown", "horizontal", "grid"];
const THEME_LIST: MindMapThemeId[] = ["cyber", "emerald", "sunset", "royal"];

function hashString(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (h * 31 + input.charCodeAt(i)) >>> 0;
  }
  return h;
}

function resolveInitialLayout(data: MindMapData): MindMapLayout {
  if (
    data.recommendedLayout &&
    LAYOUT_LIST.includes(data.recommendedLayout)
  ) {
    return data.recommendedLayout;
  }
  return LAYOUT_LIST[hashString(data.rootTitle || "topic") % LAYOUT_LIST.length];
}

function resolveInitialTheme(data: MindMapData): MindMapThemeId {
  if (data.colorTheme && THEME_LIST.includes(data.colorTheme)) {
    return data.colorTheme;
  }
  return THEME_LIST[hashString((data.rootTitle || "topic") + "_t") % THEME_LIST.length];
}

function wrapLines(text: string, maxChars: number, maxLines = 3): string[] {
  const words = (text || "").trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    if ((current + " " + w).trim().length <= maxChars) {
      current = (current + " " + w).trim();
    } else {
      if (current) lines.push(current);
      current = w;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === 0) return [""];
  return lines;
}

export const MindMapViewer: React.FC<MindMapViewerProps> = ({ data }) => {
  const gradId = useId().replace(/:/g, "");
  const [activeLayout, setActiveLayout] = useState<MindMapLayout>(() =>
    resolveInitialLayout(data)
  );
  const [activeTheme, setActiveTheme] = useState<MindMapThemeId>(() =>
    resolveInitialTheme(data)
  );
  const [zoom, setZoom] = useState(1);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    setActiveLayout(resolveInitialLayout(data));
    setActiveTheme(resolveInitialTheme(data));
    setZoom(1);
  }, [data]);

  const theme = MINDMAP_THEMES[activeTheme] || MINDMAP_THEMES.cyber;

  const dimensions = useMemo(() => {
    const branches = data.branches || [];
    const n = Math.max(1, branches.length);

    if (activeLayout === "radial") {
      return { totalWidth: 1240, totalHeight: 940, minCssWidth: "600px" };
    }
    if (activeLayout === "topdown") {
      const colW = 210;
      const colGap = 18;
      const padX = 28;
      const totalWidth = Math.max(880, padX * 2 + n * colW + (n - 1) * colGap);
      const maxChildren = branches.reduce(
        (acc, b) => Math.max(acc, (b.children || []).length),
        1
      );
      const totalHeight = Math.max(420, 260 + maxChildren * 72 + 28);
      return { totalWidth, totalHeight, minCssWidth: "620px" };
    }
    if (activeLayout === "grid") {
      const cols = n <= 2 ? n : n === 4 ? 2 : 3;
      const rows = Math.ceil(n / cols);
      let heightCursor = 122;
      for (let r = 0; r < rows; r++) {
        let maxC = 0;
        for (let c = 0; c < cols; c++) {
          const b = branches[r * cols + c];
          if (b) maxC = Math.max(maxC, (b.children || []).length);
        }
        heightCursor += 86 + maxC * 58 + 22;
      }
      return {
        totalWidth: 980,
        totalHeight: Math.max(420, heightCursor + 12),
        minCssWidth: "560px",
      };
    }

    // horizontal tree
    let cursorY = 36;
    for (const b of branches) {
      const childrenCount = (b.children || []).length;
      const blockHeight = Math.max(
        68,
        childrenCount * 52 + Math.max(0, childrenCount - 1) * 10
      );
      cursorY += blockHeight + 24;
    }
    return {
      totalWidth: 960,
      totalHeight: Math.max(360, cursorY + 20),
      minCssWidth: "640px",
    };
  }, [data, activeLayout]);

  const handleDownloadSVG = () => {
    if (!svgRef.current) return;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svgRef.current);
    const blob = new Blob([source], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(data.rootTitle || "mind-map")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")}-${activeLayout}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPNG = () => {
    if (!svgRef.current) return;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svgRef.current);
    const svgBlob = new Blob([source], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const scale = 2;
      const canvas = document.createElement("canvas");
      canvas.width = dimensions.totalWidth * scale;
      canvas.height = dimensions.totalHeight * scale;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = theme.bg;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const pngUrl = canvas.toDataURL("image/png");
        const a = document.createElement("a");
        a.href = pngUrl;
        a.download = `${(data.rootTitle || "mind-map")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")}-${activeLayout}.png`;
        a.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const branches = data.branches || [];
  const rootGradientId = `mmRootGrad-${gradId}`;

  const renderHorizontalLayout = () => {
    const childHeight = 52;
    const childGap = 10;
    const branchGap = 24;
    let cursorY = 36;

    const branchLayouts = branches.map((b, bIdx) => {
      const children = b.children || [];
      const blockHeight = Math.max(
        68,
        children.length * childHeight + Math.max(0, children.length - 1) * childGap
      );
      const branchCenterY = cursorY + blockHeight / 2;
      const laidOutChildren = children.map((child, cIdx) => ({
        title: child.title,
        detail: child.detail,
        y: cursorY + cIdx * (childHeight + childGap),
      }));
      cursorY += blockHeight + branchGap;
      return {
        branch: b,
        palette: theme.palettes[bIdx % theme.palettes.length],
        branchY: branchCenterY - 30,
        branchH: 60,
        children: laidOutChildren,
      };
    });

    const rootY = dimensions.totalHeight / 2 - 40;
    const rootLines = wrapLines(data.rootTitle, 20, 2);

    return (
      <>
        {branchLayouts.map((bItem, bIdx) => {
          const rootRightX = 225;
          const rootCenterY = rootY + 40;
          const branchLeftX = 310;
          const branchCenterY = bItem.branchY + 30;
          const branchRightX = 530;
          const childLeftX = 610;
          return (
            <g key={`h-conn-${bIdx}`}>
              <path
                d={`M ${rootRightX} ${rootCenterY} C ${rootRightX + 42} ${rootCenterY}, ${branchLeftX - 42} ${branchCenterY}, ${branchLeftX} ${branchCenterY}`}
                fill="none"
                stroke={bItem.palette.stroke}
                strokeWidth="2.5"
                strokeOpacity="0.85"
              />
              {bItem.children.map((cItem, cIdx) => {
                const childCenterY = cItem.y + 26;
                return (
                  <path
                    key={`h-c-${bIdx}-${cIdx}`}
                    d={`M ${branchRightX} ${branchCenterY} C ${branchRightX + 40} ${branchCenterY}, ${childLeftX - 40} ${childCenterY}, ${childLeftX} ${childCenterY}`}
                    fill="none"
                    stroke={bItem.palette.stroke}
                    strokeWidth="1.75"
                    strokeOpacity="0.65"
                  />
                );
              })}
            </g>
          );
        })}

        <g>
          <rect
            x="25"
            y={rootY}
            width="200"
            height="80"
            rx="16"
            fill={`url(#${rootGradientId})`}
          />
          {rootLines.map((line, idx) => (
            <text
              key={idx}
              x="125"
              y={rootY + (rootLines.length === 1 ? 45 : 35 + idx * 18)}
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="14"
              fontWeight="700"
              fontFamily="Outfit, Plus Jakarta Sans, sans-serif"
            >
              {line}
            </text>
          ))}
        </g>

        {branchLayouts.map((bItem, bIdx) => {
          const titleLines = wrapLines(bItem.branch.title, 22, 2);
          const summaryLines = wrapLines(bItem.branch.summary, 28, 1);
          return (
            <g key={`h-node-${bIdx}`}>
              <rect
                x="310"
                y={bItem.branchY}
                width="220"
                height={bItem.branchH}
                rx="14"
                fill={bItem.palette.fill}
                stroke={bItem.palette.stroke}
                strokeWidth="1.8"
              />
              {titleLines.map((line, idx) => (
                <text
                  key={idx}
                  x="324"
                  y={bItem.branchY + (titleLines.length === 1 ? 25 : 21 + idx * 15)}
                  fill="#F8FAFC"
                  fontSize="12.5"
                  fontWeight="700"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                >
                  {line}
                </text>
              ))}
              <text
                x="324"
                y={bItem.branchY + (titleLines.length === 1 ? 45 : 50)}
                fill={bItem.palette.badge}
                fontSize="10"
                fontWeight="500"
                fontFamily="Plus Jakarta Sans, sans-serif"
              >
                {summaryLines[0]}
              </text>

              {bItem.children.map((cItem, cIdx) => {
                const cTitle = wrapLines(cItem.title, 36, 1)[0];
                const cDetail = wrapLines(cItem.detail, 44, 1)[0];
                return (
                  <g key={`h-leaf-${bIdx}-${cIdx}`}>
                    <rect
                      x="610"
                      y={cItem.y}
                      width="325"
                      height="52"
                      rx="12"
                      fill="#131A2A"
                      stroke="#1E293B"
                      strokeWidth="1.2"
                    />
                    <circle
                      cx="626"
                      cy={cItem.y + 19}
                      r="4"
                      fill={bItem.palette.badge}
                    />
                    <text
                      x="638"
                      y={cItem.y + 22}
                      fill="#F8FAFC"
                      fontSize="11.5"
                      fontWeight="600"
                      fontFamily="Plus Jakarta Sans, sans-serif"
                    >
                      {cTitle}
                    </text>
                    <text
                      x="638"
                      y={cItem.y + 39}
                      fill="#94A3B8"
                      fontSize="10"
                      fontFamily="Plus Jakarta Sans, sans-serif"
                    >
                      {cDetail}
                    </text>
                  </g>
                );
              })}
            </g>
          );
        })}
      </>
    );
  };

  const renderRadialLayout = () => {
    const cx = 620;
    const cy = 470;
    const n = Math.max(1, branches.length);
    const rootLines = wrapLines(data.rootTitle, 18, 2);

    const nodes = branches.map((b, bIdx) => {
      const palette = theme.palettes[bIdx % theme.palettes.length];
      const theta = -Math.PI / 2 + (2 * Math.PI * bIdx) / n;
      const bx = cx + Math.cos(theta) * 230;
      const by = cy + Math.sin(theta) * 175;
      const children = (b.children || []).map((c, cIdx, arr) => {
        const spread = arr.length <= 2 ? 0.28 : 0.22;
        const cAngle = theta + (cIdx - (arr.length - 1) / 2) * spread;
        const staggerOuter = cIdx % 2 === 1;
        const rx = staggerOuter ? 508 : 448;
        const ry = staggerOuter ? 395 : 326;
        const rawX = cx + Math.cos(cAngle) * rx;
        const rawY = cy + Math.sin(cAngle) * ry;
        const chX = Math.max(106, Math.min(1114, rawX));
        const chY = Math.max(38, Math.min(902, rawY));
        return { child: c, x: chX, y: chY };
      });
      return { branch: b, palette, bx, by, theta, children };
    });

    return (
      <>
        {/* Subtle orbital guide rings */}
        <ellipse
          cx={cx}
          cy={cy}
          rx={230}
          ry={175}
          fill="none"
          stroke="#1E293B"
          strokeWidth="1"
          strokeDasharray="4 6"
        />
        <ellipse
          cx={cx}
          cy={cy}
          rx={475}
          ry={360}
          fill="none"
          stroke="#1E293B"
          strokeWidth="1"
          strokeDasharray="4 8"
          strokeOpacity="0.65"
        />

        {/* Radial Connectors */}
        {nodes.map((node, bIdx) => (
          <g key={`r-conn-${bIdx}`}>
            <path
              d={`M ${cx} ${cy} Q ${(cx + node.bx) / 2} ${(cy + node.by) / 2 - 12} ${node.bx} ${node.by}`}
              fill="none"
              stroke={node.palette.stroke}
              strokeWidth="2.8"
              strokeOpacity="0.85"
            />
            {node.children.map((ch, cIdx) => {
              const mx = (node.bx + ch.x) / 2;
              const my = (node.by + ch.y) / 2;
              return (
                <path
                  key={`r-c-conn-${bIdx}-${cIdx}`}
                  d={`M ${node.bx} ${node.by} Q ${mx} ${node.by} ${ch.x} ${ch.y}`}
                  fill="none"
                  stroke={node.palette.stroke}
                  strokeWidth="1.6"
                  strokeOpacity="0.65"
                />
              );
            })}
          </g>
        ))}

        {/* Child Nodes */}
        {nodes.map((node, bIdx) =>
          node.children.map((ch, cIdx) => {
            const boxW = 192;
            const boxH = 46;
            const x = ch.x - boxW / 2;
            const y = ch.y - boxH / 2;
            const cTitle = wrapLines(ch.child.title, 24, 1)[0];
            const cDetail = wrapLines(ch.child.detail, 28, 1)[0];
            return (
              <g key={`r-leaf-${bIdx}-${cIdx}`}>
                <rect
                  x={x}
                  y={y}
                  width={boxW}
                  height={boxH}
                  rx="12"
                  fill="#131A2A"
                  stroke={node.palette.stroke}
                  strokeOpacity="0.55"
                  strokeWidth="1.2"
                />
                <circle
                  cx={x + 12}
                  cy={y + 17}
                  r="3.5"
                  fill={node.palette.badge}
                />
                <text
                  x={x + 22}
                  y={y + 20}
                  fill="#F8FAFC"
                  fontSize="11"
                  fontWeight="600"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                >
                  {cTitle}
                </text>
                <text
                  x={x + 12}
                  y={y + 36}
                  fill="#94A3B8"
                  fontSize="9.5"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                >
                  {cDetail}
                </text>
              </g>
            );
          })
        )}

        {/* Branch Nodes */}
        {nodes.map((node, bIdx) => {
          const boxW = 186;
          const boxH = 56;
          const x = node.bx - boxW / 2;
          const y = node.by - boxH / 2;
          const bTitle = wrapLines(node.branch.title, 20, 2);
          return (
            <g key={`r-br-${bIdx}`}>
              <rect
                x={x}
                y={y}
                width={boxW}
                height={boxH}
                rx="14"
                fill={node.palette.fill}
                stroke={node.palette.stroke}
                strokeWidth="2"
              />
              {bTitle.map((line, lIdx) => (
                <text
                  key={lIdx}
                  x={node.bx}
                  y={y + (bTitle.length === 1 ? 32 : 24 + lIdx * 15)}
                  textAnchor="middle"
                  fill="#F8FAFC"
                  fontSize="12"
                  fontWeight="700"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                >
                  {line}
                </text>
              ))}
            </g>
          );
        })}

        {/* Central Root Node */}
        <g>
          <rect
            x={cx - 110}
            y={cy - 44}
            width="220"
            height="88"
            rx="44"
            fill={`url(#${rootGradientId})`}
            stroke="#FFFFFF"
            strokeOpacity="0.25"
            strokeWidth="2"
          />
          {rootLines.map((line, idx) => (
            <text
              key={idx}
              x={cx}
              y={cy + (rootLines.length === 1 ? 5 : -4 + idx * 18)}
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="14.5"
              fontWeight="700"
              fontFamily="Outfit, Plus Jakarta Sans, sans-serif"
            >
              {line}
            </text>
          ))}
        </g>
      </>
    );
  };

  const renderTopDownLayout = () => {
    const n = Math.max(1, branches.length);
    const colW = 210;
    const colGap = 18;
    const contentW = n * colW + (n - 1) * colGap;
    const startX = (dimensions.totalWidth - contentW) / 2;
    const rootX = dimensions.totalWidth / 2 - 140;
    const rootY = 26;
    const busY = 124;
    const branchY = 150;
    const rootLines = wrapLines(data.rootTitle, 24, 2);

    const columns = branches.map((b, bIdx) => {
      const x = startX + bIdx * (colW + colGap);
      return {
        branch: b,
        palette: theme.palettes[bIdx % theme.palettes.length],
        x,
        cx: x + colW / 2,
      };
    });

    const firstCx = columns[0]?.cx ?? dimensions.totalWidth / 2;
    const lastCx = columns[columns.length - 1]?.cx ?? dimensions.totalWidth / 2;

    return (
      <>
        {/* Vertical stem from root to horizontal bus */}
        <line
          x1={dimensions.totalWidth / 2}
          y1={rootY + 72}
          x2={dimensions.totalWidth / 2}
          y2={busY}
          stroke={theme.rootStops[0]}
          strokeWidth="2.6"
        />
        {columns.length > 1 && (
          <line
            x1={firstCx}
            y1={busY}
            x2={lastCx}
            y2={busY}
            stroke="#334155"
            strokeWidth="2.4"
          />
        )}

        {/* Root Node */}
        <g>
          <rect
            x={rootX}
            y={rootY}
            width="280"
            height="72"
            rx="16"
            fill={`url(#${rootGradientId})`}
          />
          {rootLines.map((line, idx) => (
            <text
              key={idx}
              x={dimensions.totalWidth / 2}
              y={rootY + (rootLines.length === 1 ? 41 : 32 + idx * 17)}
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="14.5"
              fontWeight="700"
              fontFamily="Outfit, Plus Jakarta Sans, sans-serif"
            >
              {line}
            </text>
          ))}
        </g>

        {/* Columns */}
        {columns.map((col, bIdx) => {
          const bTitle = wrapLines(col.branch.title, 20, 2);
          const bSum = wrapLines(col.branch.summary, 25, 1)[0];
          const children = col.branch.children || [];
          const trunkX = col.x + 14;
          const lastChildY =
            children.length > 0 ? 240 + (children.length - 1) * 72 + 29 : branchY + 66;

          return (
            <g key={`td-col-${bIdx}`}>
              {/* Drop line from bus to branch header */}
              <line
                x1={col.cx}
                y1={busY}
                x2={col.cx}
                y2={branchY}
                stroke={col.palette.stroke}
                strokeWidth="2.4"
              />

              {/* Branch Header Box */}
              <rect
                x={col.x}
                y={branchY}
                width={colW}
                height="66"
                rx="14"
                fill={col.palette.fill}
                stroke={col.palette.stroke}
                strokeWidth="1.8"
              />
              {bTitle.map((line, lIdx) => (
                <text
                  key={lIdx}
                  x={col.cx}
                  y={branchY + (bTitle.length === 1 ? 28 : 22 + lIdx * 15)}
                  textAnchor="middle"
                  fill="#F8FAFC"
                  fontSize="12"
                  fontWeight="700"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                >
                  {line}
                </text>
              ))}
              <text
                x={col.cx}
                y={branchY + (bTitle.length === 1 ? 49 : 54)}
                textAnchor="middle"
                fill={col.palette.badge}
                fontSize="9.5"
                fontFamily="Plus Jakarta Sans, sans-serif"
              >
                {bSum}
              </text>

              {/* Vertical trunk line to children */}
              {children.length > 0 && (
                <line
                  x1={trunkX}
                  y1={branchY + 66}
                  x2={trunkX}
                  y2={lastChildY}
                  stroke={col.palette.stroke}
                  strokeWidth="1.8"
                  strokeOpacity="0.7"
                />
              )}

              {/* Child Cards */}
              {children.map((ch, cIdx) => {
                const cy = 240 + cIdx * 72;
                const cTitle = wrapLines(ch.title, 22, 1)[0];
                const cDetail = wrapLines(ch.detail, 26, 2);
                return (
                  <g key={`td-ch-${bIdx}-${cIdx}`}>
                    <line
                      x1={trunkX}
                      y1={cy + 29}
                      x2={col.x + 26}
                      y2={cy + 29}
                      stroke={col.palette.stroke}
                      strokeWidth="1.6"
                      strokeOpacity="0.7"
                    />
                    <rect
                      x={col.x + 26}
                      y={cy}
                      width={colW - 26}
                      height="58"
                      rx="11"
                      fill="#131A2A"
                      stroke="#1E293B"
                      strokeWidth="1.2"
                    />
                    <text
                      x={col.x + 36}
                      y={cy + 20}
                      fill="#F8FAFC"
                      fontSize="11"
                      fontWeight="600"
                      fontFamily="Plus Jakarta Sans, sans-serif"
                    >
                      {cTitle}
                    </text>
                    {cDetail.map((dLine, dIdx) => (
                      <text
                        key={dIdx}
                        x={col.x + 36}
                        y={cy + 36 + dIdx * 13}
                        fill="#94A3B8"
                        fontSize="9.5"
                        fontFamily="Plus Jakarta Sans, sans-serif"
                      >
                        {dLine}
                      </text>
                    ))}
                  </g>
                );
              })}
            </g>
          );
        })}
      </>
    );
  };

  const renderGridLayout = () => {
    const n = Math.max(1, branches.length);
    const cols = n <= 2 ? n : n === 4 ? 2 : 3;
    const rows = Math.ceil(n / cols);
    const padX = 24;
    const gap = 18;
    const cardW = (dimensions.totalWidth - padX * 2 - (cols - 1) * gap) / cols;

    let yCursor = 122;
    const rowCards: Array<{
      x: number;
      y: number;
      w: number;
      h: number;
      branch: MindMapData["branches"][number];
      palette: BranchColors;
      idx: number;
    }> = [];

    for (let r = 0; r < rows; r++) {
      let maxChildren = 0;
      for (let c = 0; c < cols; c++) {
        const b = branches[r * cols + c];
        if (b) maxChildren = Math.max(maxChildren, (b.children || []).length);
      }
      const rowH = 84 + maxChildren * 58 + 14;
      for (let c = 0; c < cols; c++) {
        const bIdx = r * cols + c;
        const b = branches[bIdx];
        if (!b) continue;
        rowCards.push({
          x: padX + c * (cardW + gap),
          y: yCursor,
          w: cardW,
          h: rowH,
          branch: b,
          palette: theme.palettes[bIdx % theme.palettes.length],
          idx: bIdx,
        });
      }
      yCursor += rowH + 18;
    }

    const rootTitleLine = wrapLines(data.rootTitle, 46, 1)[0];
    const subLine = wrapLines(data.subtitle || "Concept Breakdown", 66, 1)[0];

    return (
      <>
        {/* Banner Header */}
        <rect
          x="24"
          y="22"
          width={dimensions.totalWidth - 48}
          height="78"
          rx="16"
          fill={`url(#${rootGradientId})`}
        />
        <text
          x={dimensions.totalWidth / 2}
          y="55"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="17"
          fontWeight="700"
          fontFamily="Outfit, Plus Jakarta Sans, sans-serif"
        >
          {rootTitleLine}
        </text>
        <text
          x={dimensions.totalWidth / 2}
          y="78"
          textAnchor="middle"
          fill="#E2E8F0"
          fontSize="11.5"
          fontWeight="500"
          fontFamily="Plus Jakarta Sans, sans-serif"
        >
          {subLine}
        </text>

        {/* Color-Coded Concept Cards */}
        {rowCards.map((card) => {
          const titleChars = cols === 2 ? 34 : 24;
          const bTitle = wrapLines(card.branch.title, titleChars, 2);
          const bSum = wrapLines(card.branch.summary, titleChars + 8, 1)[0];
          return (
            <g key={`grid-card-${card.idx}`}>
              <rect
                x={card.x}
                y={card.y}
                width={card.w}
                height={card.h}
                rx="16"
                fill="#111827"
                stroke={card.palette.stroke}
                strokeWidth="1.6"
              />
              {/* Colored Top Strip */}
              <rect
                x={card.x}
                y={card.y}
                width={card.w}
                height="68"
                rx="16"
                fill={card.palette.fill}
              />
              <rect
                x={card.x}
                y={card.y + 52}
                width={card.w}
                height="16"
                fill={card.palette.fill}
              />
              <circle
                cx={card.x + 22}
                cy={card.y + 24}
                r="10"
                fill={card.palette.stroke}
              />
              <text
                x={card.x + 22}
                y={card.y + 28}
                textAnchor="middle"
                fill="#0B0F19"
                fontSize="11"
                fontWeight="800"
                fontFamily="Outfit, sans-serif"
              >
                {card.idx + 1}
              </text>
              {bTitle.map((line, lIdx) => (
                <text
                  key={lIdx}
                  x={card.x + 40}
                  y={card.y + (bTitle.length === 1 ? 28 : 22 + lIdx * 15)}
                  fill="#F8FAFC"
                  fontSize="12.5"
                  fontWeight="700"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                >
                  {line}
                </text>
              ))}
              <text
                x={card.x + 14}
                y={card.y + 58}
                fill={card.palette.badge}
                fontSize="10"
                fontWeight="500"
                fontFamily="Plus Jakarta Sans, sans-serif"
              >
                {bSum}
              </text>

              {/* Inner Sub-Concept Rows */}
              {(card.branch.children || []).map((ch, cIdx) => {
                const cy = card.y + 80 + cIdx * 58;
                const cTitle = wrapLines(ch.title, titleChars + 4, 1)[0];
                const cDetail = wrapLines(ch.detail, titleChars + 10, 1)[0];
                return (
                  <g key={`grid-ch-${card.idx}-${cIdx}`}>
                    <rect
                      x={card.x + 12}
                      y={cy}
                      width={card.w - 24}
                      height="48"
                      rx="10"
                      fill="#0B0F19"
                      stroke="#1E293B"
                      strokeWidth="1"
                    />
                    <circle
                      cx={card.x + 25}
                      cy={cy + 17}
                      r="3.5"
                      fill={card.palette.badge}
                    />
                    <text
                      x={card.x + 35}
                      y={cy + 20}
                      fill="#F8FAFC"
                      fontSize="11.5"
                      fontWeight="600"
                      fontFamily="Plus Jakarta Sans, sans-serif"
                    >
                      {cTitle}
                    </text>
                    <text
                      x={card.x + 22}
                      y={cy + 37}
                      fill="#94A3B8"
                      fontSize="10"
                      fontFamily="Plus Jakarta Sans, sans-serif"
                    >
                      {cDetail}
                    </text>
                  </g>
                );
              })}
            </g>
          );
        })}
      </>
    );
  };

  return (
    <div className="my-2 rounded-2xl bg-[#0B0F19] border border-slate-800 overflow-hidden">
      {/* Primary Toolbar */}
      <div className="px-3.5 py-2.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-[#131A2A]">
        <div className="min-w-0">
          <div className="font-display text-xs sm:text-sm font-bold text-white truncate">
            {data.rootTitle}
          </div>
          {data.subtitle && (
            <div className="text-[11px] text-slate-400 truncate">
              {data.subtitle}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.15).toFixed(2)))}
            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg bg-[#0B0F19] border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
            aria-label="Zoom out mind map"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            className="min-h-[34px] px-2 rounded-lg bg-[#0B0F19] border border-slate-700 text-[11px] font-semibold text-slate-300 hover:text-white cursor-pointer"
            aria-label="Reset zoom"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2, +(z + 0.15).toFixed(2)))}
            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg bg-[#0B0F19] border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
            aria-label="Zoom in mind map"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleDownloadSVG}
            className="min-h-[34px] px-2.5 rounded-lg bg-[#0B0F19] border border-slate-700 text-[11px] font-semibold text-[#38BDF8] hover:border-[#38BDF8] flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3 h-3" />
            <span>SVG</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadPNG}
            className="min-h-[34px] px-2.5 rounded-lg bg-[#3B82F6] text-[11px] font-semibold text-white hover:bg-[#2563EB] flex items-center gap-1 cursor-pointer"
          >
            <ImageIcon className="w-3 h-3" />
            <span>PNG</span>
          </button>
        </div>
      </div>

      {/* Style & Theme Switcher Bar */}
      <div className="px-3.5 py-2 border-b border-slate-800/80 bg-[#0F1625] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {LAYOUT_OPTIONS.map((opt) => {
            const active = activeLayout === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setActiveLayout(opt.id)}
                className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                  active
                    ? "bg-[#3B82F6]/20 border border-[#3B82F6] text-[#38BDF8]"
                    : "bg-[#0B0F19] border border-slate-800 text-slate-400 hover:text-white hover:border-slate-700"
                }`}
              >
                {opt.icon}
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5" aria-label="Color theme options">
          {THEME_LIST.map((tId) => {
            const cfg = MINDMAP_THEMES[tId];
            const selected = activeTheme === tId;
            return (
              <button
                key={tId}
                type="button"
                onClick={() => setActiveTheme(tId)}
                title={`${cfg.label} theme`}
                aria-label={`Switch to ${cfg.label} mind map theme`}
                className={`w-5 h-5 rounded-full transition cursor-pointer border-2 ${
                  selected ? "border-white scale-110" : "border-transparent opacity-70 hover:opacity-100"
                }`}
                style={{ backgroundColor: cfg.swatch }}
              />
            );
          })}
        </div>
      </div>

      {/* Scrollable Interactive SVG Canvas */}
      <div className="overflow-auto custom-scroll max-h-[480px] p-3">
        <div
          style={{
            width: `${zoom * 100}%`,
            minWidth: dimensions.minCssWidth,
          }}
        >
          <svg
            ref={svgRef}
            viewBox={`0 0 ${dimensions.totalWidth} ${dimensions.totalHeight}`}
            xmlns="http://www.w3.org/2000/svg"
            className="w-full h-auto block select-none"
          >
            <defs>
              <linearGradient id={rootGradientId} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={theme.rootStops[0]} />
                <stop offset="55%" stopColor={theme.rootStops[1]} />
                <stop offset="100%" stopColor={theme.rootStops[2]} />
              </linearGradient>
            </defs>

            <rect
              x="0"
              y="0"
              width={dimensions.totalWidth}
              height={dimensions.totalHeight}
              fill={theme.bg}
              rx="16"
            />

            {activeLayout === "radial" && renderRadialLayout()}
            {activeLayout === "topdown" && renderTopDownLayout()}
            {activeLayout === "horizontal" && renderHorizontalLayout()}
            {activeLayout === "grid" && renderGridLayout()}
          </svg>
        </div>
      </div>
    </div>
  );
};
