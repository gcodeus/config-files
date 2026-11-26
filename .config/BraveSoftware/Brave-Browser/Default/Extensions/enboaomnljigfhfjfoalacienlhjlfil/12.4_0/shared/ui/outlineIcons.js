/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

/** Small, consistently stroked navigation symbols. */
const outlinePaths = Object.freeze({
  lock: ['M7 10V7a5 5 0 0 1 10 0v3', 'M5 10h14v11H5Z'],
  copy: ['M8 8H5a2 2 0 0 0-2 2v10a1 1 0 0 0 1 1h10a2 2 0 0 0 2-2v-3M10 3h7l4 4v9H9V4a1 1 0 0 1 1-1Z'],
  check: ['m5 12 4 4L19 6'],
  trash: ['M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7'],
  backup: ['M3 10a9 9 0 1 1 2 8', 'M3 4v6h6', 'M12 7v5l3 2'],
  power: ['M12 2v10', 'M6 5a9 9 0 1 0 12 0'],
  sidePanel: ['M4 3h16a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z', 'M15 3v18'],
  search: ['M19 10a9 9 0 1 1-18 0 9 9 0 0 1 18 0', 'm16.5 16.5 5.5 5.5'],
  close: ['M6 6l12 12M18 6 6 18'],
  document: ['M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z', 'M8 7h8M8 12h8M8 17h4'],
  focus: ['M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0', 'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0'],
  clock: ['M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0', 'M12 6v6l4 2'],
  filter: ['M3 3h18l-7 9v9l-4-3v-6L3 3Z'],
  shield: ['M12 2 3 6v6c0 5 9 10 9 10s9-5 9-10V6l-9-4Z'],
  gear: ['M19.96 12.78 L21.57 14.90 L20.82 16.71 L18.18 17.08 L17.08 18.18 L16.71 20.82 L14.90 21.57 L12.78 19.96 L11.22 19.96 L9.10 21.57 L7.29 20.82 L6.92 18.18 L5.82 17.08 L3.18 16.71 L2.43 14.90 L4.04 12.78 L4.04 11.22 L2.43 9.10 L3.18 7.29 L5.82 6.92 L6.92 5.82 L7.29 3.18 L9.10 2.43 L11.22 4.04 L12.78 4.04 L14.90 2.43 L16.71 3.18 L17.08 5.82 L18.18 6.92 L20.82 7.29 L21.57 9.10 L19.96 11.22Z', 'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0'],
  stopwatch: ['M10 2h4m-2 0v3m7 1 1-1', 'M12 9v4', 'M20 13a8 8 0 1 1-16 0 8 8 0 0 1 16 0'],
  calendar: ['M8 2v4m8-4v4', 'M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm-2 5h18', 'M7 13h.01M12 13h.01M17 13h.01M7 17h.01M12 17h.01M17 17h.01'],
  layers: ['m12 3 10 5-10 5L2 8 12 3Z', 'm2 13 10 5 10-5M2 18l10 5 10-5'],
  circleCheck: ['M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0', 'm8 12 3 3 5-6'],
  shieldCheck: ["M12 2 3 6v6c0 5 9 10 9 10s9-5 9-10V6l-9-4Z", "m8 12 3 3 5-6"],
  user: ['M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0', 'M4 21v-2a8 8 0 0 1 16 0v2'],
  cloud: ['M6 19a4 4 0 0 1 0-8c.4 0 .8.1 1.2.2C8 8.7 10.3 7 13 7c3 0 5.5 2.2 5.9 5h.1a3.5 3.5 0 0 1 0 7H6Z'],
  import: ['M14 2H6v6m0 8v6h14V8l-6-6v6h6', 'M2 12h10m-4-4 4 4-4 4'],
  palette: ['M12 3a9 9 0 1 0 0 18c2 0 2-2 1-3s0-3 2-3h3c4 0 3-12-6-12Z', 'M7 8h.01M12 6h.01M17 9h.01M6 13h.01'],
  globe: ['M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0', 'M3 12h18M12 3c-5 5-5 13 0 18 5-5 5-13 0-18Z'],
  keyboard: ['M3 5h18v14H3Z', 'M6 8h.01M10 8h.01M14 8h.01M18 8h.01M6 11h.01M10 11h.01M14 11h.01M18 11h.01M7 16h10'],
  apps: ['M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z'],
  star: ['m12 3 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1 3-6Z'],
  message: ['M4 3h16v14H9l-5 4V3Z', 'M8 8h8M8 12h5'],
  sliders: ['M4 5h16M4 12h16M4 19h16', 'M8 3v4M16 10v4M10 17v4'],
  browserWindow: ['M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z', 'M3 8h18M6 5.5h.01M9 5.5h.01'],
  external: ['M14 3h7v7M21 3l-9 9', 'M10 4H4v16h16v-6'],
  sparkles: ['m9 3 2.5 6.5L18 12l-6.5 2.5L9 21l-2.5-6.5L0 12l6.5-2.5L9 3Z', 'M19 2v6m-3-3h6'],
  bolt: ['m13 2-9 12h7l-1 8L21 9h-8l1-7Z'],
  heart: ['M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z'],
  hourglass: ['M5 2h14M5 22h14', 'M7 2v5c0 2 2 3 5 5-3 2-5 3-5 5v5M17 2v5c0 2-2 3-5 5 3 2 5 3 5 5v5'],
});

export function createOutlineIcon(name, documentRef = document) {
  const paths = outlinePaths[name];
  if (!paths) throw new RangeError(`Unknown outline icon: ${name}`);
  const svg = documentRef.createElementNS('http://www.w3.org/2000/svg', 'svg');
  for (const [key, value] of Object.entries({
    viewBox: '0 0 24 24', width: '22', height: '22', fill: 'none',
    stroke: 'currentColor', 'stroke-width': '1.8',
    'stroke-linecap': 'round', 'stroke-linejoin': 'round',
    'aria-hidden': 'true', focusable: 'false',
  })) svg.setAttribute(key, value);
  svg.dataset.icon = name;
  for (const d of paths) {
    const path = documentRef.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}
