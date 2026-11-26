/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

/**
 * Dependency-free countdown loader builders for popup and iframe screens.
 */
const SVG_NS = "http://www.w3.org/2000/svg";

const svgCountdownElements = [
  {
    tag: "svg",
    attrs: [
      { name: "class", value: "countdown-svg" },
      { name: "viewBox", value: "0 0 100 100" },
    ],
  },
  {
    tag: "circle",
    attrs: [
      { name: "cx", value: "50" },
      { name: "cy", value: "50" },
      { name: "r", value: "45" },
      { name: "fill", value: "none" },
      { name: "class", value: "countdown-track" },
      { name: "stroke-width", value: "3" },
    ],
  },
  {
    tag: "circle",
    attrs: [
      { name: "cx", value: "50" },
      { name: "cy", value: "50" },
      { name: "r", value: "45" },
      { name: "stroke-dasharray", value: "283" },
      { name: "stroke-dashoffset", value: "283" },
      { name: "fill", value: "none" },
      { name: "stroke-width", value: "3" },
      { name: "class", value: "countdown-ring" },
    ],
  },
];

export function buildSubtleLoader() {
  const wrapper = document.createElement("div");
  wrapper.id = "countdown-indicator";
  const dots = document.createElement("div");
  dots.className = "dots-container";
  Array.from({ length: 3 }, (_, index) => index).forEach((delay) => {
    const dot = document.createElement("div");
    dot.className = "dot loading-dots";
    dot.style.animationDelay = `${delay}s`;
    dots.appendChild(dot);
  });
  wrapper.appendChild(dots);
  return wrapper;
}

export function buildDetailedLoader({ countDownTime }) {
  const wrapper = document.createElement("div");
  wrapper.id = "countdown-timer";
  const createSvgElement = ({ tag, attrs }) => {
    const element = document.createElementNS(SVG_NS, tag);
    attrs.forEach(({ name, value }) => element.setAttribute(name, value));
    return element;
  };
  const [svgDefinition, trackDefinition, ringDefinition] =
    svgCountdownElements;
  const svg = createSvgElement(svgDefinition);
  const track = createSvgElement(trackDefinition);
  const ring = createSvgElement(ringDefinition);
  ring.style.setProperty("--animationDuration", `${countDownTime}s`);
  svg.appendChild(track);
  svg.appendChild(ring);
  const textWrapper = document.createElement("div");
  textWrapper.className = "countdown-text-wrapper";
  const countdownText = document.createElement("span");
  countdownText.id = "countdown-text";
  countdownText.textContent = countDownTime;
  textWrapper.appendChild(countdownText);
  wrapper.appendChild(svg);
  wrapper.appendChild(textWrapper);
  return wrapper;
}
