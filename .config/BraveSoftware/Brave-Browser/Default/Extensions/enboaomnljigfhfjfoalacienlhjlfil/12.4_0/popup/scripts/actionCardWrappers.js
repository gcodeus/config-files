/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

/**
 * Dependency-free action-card wrappers.
 */
export const linkActionCardWrapper = ({
  sectionId,
  href,
  content,
}) => /*html*/ `
    <a
      class="ut-action-card ut-navigation-card"
      id="${sectionId}"
      href="${href}"
      target="_blank"
    >${content}
    </a>`;
