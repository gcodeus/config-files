/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

const summaryTemplateCopy = (key) => globalThis.UnTrapUiCopy.get(key);

function getVideoSummarizeContent() {
  return `
      <div class="video-summarize-container">
        <div class="tabs-content-container">
          <div
            class="ut-header-nav ut-segmented-control" data-content="icon" data-embedded="true"
            role="tablist"
            aria-label="${summaryTemplateCopy("nav.summaryNavigation")}"
          >
            <button
              type="button"
              class="ut-header-nav__item ut-header-nav__item--group-toggle tabs-element"
              id="keyInsights"
              role="tab"
              tabindex="0"
              aria-selected="false"
              data-tooltip="${summaryTemplateCopy("summary.keyInsights")}"
              aria-label="${summaryTemplateCopy("summary.keyInsights")}"
            >
              <div class="ut-header-nav__item-inner">
                <div
                  class="ut-header-nav__icon"
                  data-summary-tab-icon="insights"
                >${summaryIcon("tabInsights")}</div>
              </div>
            </button>
            <button
              type="button"
              class="ut-header-nav__item tabs-element"
              id="timeStampsSummary"
              role="tab"
              tabindex="0"
              aria-selected="false"
              data-tooltip="${summaryTemplateCopy("summary.timestamped")}"
              aria-label="${summaryTemplateCopy("summary.timestamped")}"
            >
              <div class="ut-header-nav__item-inner">
                <div
                  class="ut-header-nav__icon"
                  data-summary-tab-icon="timestamps"
                >${summaryIcon("tabTimestamps")}</div>
              </div>
            </button>
            <button
              type="button"
              class="ut-header-nav__item tabs-element"
              id="topComments"
              role="tab"
              tabindex="0"
              aria-selected="false"
              data-tooltip="${summaryTemplateCopy("summary.topComments")}"
              aria-label="${summaryTemplateCopy("summary.topComments")}"
            >
              <div class="ut-header-nav__item-inner">
                <div
                  class="ut-header-nav__icon"
                  data-summary-tab-icon="comments"
                >${summaryIcon("tabComments")}</div>
              </div>
            </button>
            <button
              type="button"
              class="ut-header-nav__item tabs-element"
              id="transcripts"
              role="tab"
              tabindex="0"
              aria-selected="false"
              data-tooltip="${summaryTemplateCopy("summary.transcript")}"
              aria-label="${summaryTemplateCopy("summary.transcript")}"
            >
              <div class="ut-header-nav__item-inner">
                <div
                  class="ut-header-nav__icon"
                  data-summary-tab-icon="transcript"
                >${summaryIcon("tabTranscript")}</div>
              </div>
            </button>
          </div>
          
          <div class="summary-header-actions">
            <div class="transcript-language-selector-container">
              <button
                type="button"
                class="ut-icon-button transcript-language-button summary-settings-button"
                data-size="sm"
                data-purpose="settings"
                aria-pressed="false"
                aria-label="${summaryTemplateCopy("common.settings")}"
              >
                ${summaryIcon("settings")}
              </button>
            </div>
            <button
              type="button"
              class="ut-icon-button close-container header-close-action summary-close-button"
              data-purpose="close"
              aria-label="${summaryTemplateCopy("common.close")}"
            >
              ${summaryIcon("close")}
            </button>
          </div>
        </div>
      </div>
      

      <div id="contentContainer" class="content-container" data-state="active">
        <div class="summary-loading">
          <div class="summary-loading__spinner"></div>
          <p class="summary-loading__title">${summaryTemplateCopy("summary.loading")}</p>
        </div>
      </div>

      <div
        id="settingsContainer"
        class="settings-container summary-settings-surface"
        data-state="inactive"
      >
        <div class="ut-stack-lg">
        <section class="settingsGroup feature-settings summary-settings-section">
          <div class="ut-section-header settings-group-header">
            <div class="ut-section-title-group">
              <div class="ut-section-title-inner">
                <h3 class="ut-section-title settings-group-title ut-truncate">${summaryTemplateCopy("summary.features")}</h3>
              </div>
            </div>
          </div>

          <ul class="ut-option-group ut-settings-list features-list summary-settings-list">
            <li class="ut-option-row ut-interactive features-item summary-settings-row">
              <label class="ut-control-label">
                <span class="ut-option-row__label">${summaryTemplateCopy("summary.generateAutomatically")}</span>
                <span class="ut-switch summary-settings-toggle">
                  <input
                    class="ut-switch__input"
                    type="checkbox"
                    id="untrap_generate_automatically"
                    aria-label="${summaryTemplateCopy("summary.generateAutomatically")}"
                  />
                  <span class="ut-switch__track summary-settings-toggle-track"></span>
                </span>
              </label>
            </li>

            <li class="ut-option-row ut-interactive features-item summary-settings-row">
              <label class="ut-control-label">
                <span class="ut-option-row__label">${summaryTemplateCopy("summary.addButton")}</span>
                <span class="ut-switch summary-settings-toggle">
                  <input
                    class="ut-switch__input"
                    type="checkbox"
                    id="untrap_global_add_summarize_button"
                    aria-label="${summaryTemplateCopy("summary.addButton")}"
                  />
                  <span class="ut-switch__track summary-settings-toggle-track"></span>
                </span>
              </label>
            </li>

            <li class="ut-option-row ut-interactive features-item summary-settings-row ut-select-row">
              <label class="ut-control-label">
                <span class="ut-option-row__label">${summaryTemplateCopy("summary.language")}</span>
                <span class="ut-select-wrap ut-select-wrap--row summary-settings-select-container">
                  <span class="ut-select-value summary-settings-select-value" aria-hidden="true">English</span>
                  <span class="ut-select-chevron" aria-hidden="true"></span>
                  <select
                    class="language-selector ut-select summary-settings-select" data-variant="compact"
                    aria-label="${summaryTemplateCopy("summary.language")}"
                  >
                    ${translateLanguageArray
                      .map(
                        ({ name }) =>
                          `<option value="${name}">${name}</option>`,
                      )
                      .join("")}
                  </select>
                  <span
                    class="summary-settings-select-caret"
                    aria-hidden="true"
                  ></span>
                </span>
              </label>
            </li>
          </ul>
        </section>

        </div>
      </div>
      `;
}

function getLoginFormContent() {
  const isSafariAuth = isBrowserSafari();
  return `
    <div class="video-summarize-container">
      <div class="close-header">
        <p class="close-container-title">UnTrap for YouTube</p>
        <button
          type="button"
          class="ut-icon-button close-container header-close-action"
          data-purpose="close"
          aria-label="${summaryTemplateCopy("common.close")}"
        >
          <span class="ut-close-icon" aria-hidden="true"></span>
        </button>
      </div>
    </div>

    <div
      id="contentContainer"
      class="content-container loginFormContainer"
      data-state="active"
    >
      <div class="ut-screen__body" data-state="active">
        <h3>${summaryTemplateCopy("summary.authTitle")}</h3>
        <p class="ut-section-description">
          ${
            isSafariAuth
              ? summaryTemplateCopy("summary.authSafariDescription")
              : summaryTemplateCopy("summary.authBrowserDescription")
          }
        </p>
        <p class="ut-field__error" id="summaryAuthStatus" role="alert"></p>
        <div class="ut-screen__actions">
          <button type="button" class="ut-button" data-ut-button data-size="default" data-variant="primary" id="summaryOpenExtensionAuth">
            <span class="ut-button__label">${isSafariAuth
              ? summaryTemplateCopy("summary.openApp")
              : summaryTemplateCopy("summary.openExtension")}
          </span></button>
        </div>
      </div>
    </div>`;
}
