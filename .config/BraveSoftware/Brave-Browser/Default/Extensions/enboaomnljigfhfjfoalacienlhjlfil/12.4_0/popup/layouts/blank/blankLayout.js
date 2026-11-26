/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

export function createBlankLayout(context) {
  const root = document.createElement("div");
  root.className = "layout layout--blank";

  const outlet = document.createElement("div");
  outlet.className = "outlet";

  root.appendChild(outlet);

  function mount() {}

  function unmount() {}

  return {
    element: root,
    outlet,
    mount,
    unmount,
  };
}
