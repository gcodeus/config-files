/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

export const htmlTemplates = {
  mainScreen: /*html*/ `
        <div class="homeModeSelector secondLine">
          <div class="environmentControl">
            <button
              type="button"
              class="ut-top-select environmentButton"
              aria-haspopup="menu"
              aria-expanded="false"
            >
              <span class="ut-top-select__text environmentButtonText">
                <span class="ut-top-select__eyebrow environmentButtonLabel">Preset</span>
                <span class="ut-top-select__value environmentButtonName"></span>
              </span>
              <i
                class="fa-solid fa-chevron-down ut-top-select__chevron environmentButtonChevron"
                aria-hidden="true"
              ></i>
            </button>
            <div class="environmentPopover" role="menu" hidden>
              <div class="environmentPopoverHeader">Presets</div>
              <div class="environmentPopoverList"></div>
              <div class="environmentPopoverDivider" aria-hidden="true"></div>
              <button type="button" class="ut-list-row ut-menu-option environmentPopoverAction environmentManageButton" role="menuitem">
                <span>Manage Presets</span>
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>
          <div class="optionCategorySelector">
            <div
              class="categorySelectContainer"
              id="homeCategorySelectContainer"
            >
              <button
                type="button"
                class="ut-top-select categorySelectTrigger environmentButton"
                id="categorySelectTrigger"
                aria-haspopup="dialog"
                aria-expanded="false"
                aria-controls="featureNavigatorOverlay"
              >
                <span class="ut-top-select__text environmentButtonText">
                  <span class="browserFeaturesButtonEyebrow">
                    <span class="ut-top-select__eyebrow environmentButtonLabel browserFeaturesButtonLabel"></span>
                    <span class="ut-action-card__badge ut-badge browserFeaturesPlusBadge" data-variant="plus" aria-label="UnTrap Pro" hidden>Pro</span>
                  </span>
                  <span class="browserFeaturesButtonValue">
                    <span class="ut-top-select__value environmentButtonName browserFeaturesButtonName"></span>
                  </span>
                </span>
                <i
                  class="fa-solid fa-chevron-down ut-top-select__chevron environmentButtonChevron"
                  aria-hidden="true"
                ></i>
              </button>
            </div>
          </div>
        </div>

        <div
          class="ut-overlay featureNavigatorOverlay"
          id="featureNavigatorOverlay"
          data-presentation="responsive-sheet"
          data-state="closed"
          aria-hidden="true"
          hidden
        >
          <button
            type="button"
            class="ut-overlay__backdrop"
            data-ut-overlay-dismiss
            aria-hidden="true"
          ></button>
          <section
            class="ut-surface featureNavigator"
            role="dialog"
            aria-modal="true"
            aria-labelledby="featureNavigatorTitle"
            tabindex="-1"
          >
            <div class="featureNavigatorSticky">
              <div class="featureNavigatorDragTarget" aria-hidden="true">
                <span class="featureNavigatorDragIndicator"></span>
              </div>
              <header class="ut-surface__header featureNavigatorHeader">
                <h2
                  class="ut-surface__title featureNavigatorTitle"
                  id="featureNavigatorTitle"
                ></h2>
                <button
                  type="button"
                  class="ut-icon-button featureNavigatorClose"
                  data-purpose="close"
                  data-ut-overlay-close
                ></button>
              </header>
              <div class="featureNavigatorSearch">
                <span class="ut-field__leading featureNavigatorSearchLeading">
                  <i
                    class="fa-solid fa-magnifying-glass"
                    aria-hidden="true"
                  ></i>
                </span>
                <input
                  type="search"
                  id="featureNavigatorSearch"
                  class="ut-text-input ut-glass-surface ut-form-control ut-form-state"
                  autocomplete="off"
                  spellcheck="false"
                />
                <button
                  type="button"
                  class="ut-icon-button featureNavigatorSearchClear"
                  data-size="sm"
                  hidden
                >
                  <span class="ut-close-icon" aria-hidden="true"></span>
                </button>
              </div>
            </div>
            <div
              class="ut-surface__body featureNavigatorScroll"
              id="featureNavigatorContent"
            ></div>
            <p
              class="ut-visually-hidden featureNavigatorStatus"
              role="status"
              aria-live="polite"
            ></p>
          </section>
        </div>

        <div class="homeRecommended">
          <!-- Section Groups -->
          <div class="optimizeOptionsContainer"></div>

          <button
            type="button"
            class="ut-button floatingReviewTrigger"
            data-variant="secondary"
            id="floatingReviewTrigger"
            aria-label=""
          >
            <svg
              class="floatingReviewTriggerIcon"
              viewBox="0 0 24 24"
              aria-hidden="true"
              focusable="false"
            >
              <path
                transform="translate(0 1.25)"
                d="M12 2.75 14.86 8.54 21.25 9.47 16.63 13.97 17.72 20.33 12 17.32 6.28 20.33 7.37 13.97 2.75 9.47 9.14 8.54 12 2.75Z"
              ></path>
            </svg>
            <span class="rate-untrap-text"></span>
          </button>
        </div>

        <div class="homeOptionsWorkspace">
          <div class="activeFeaturesEmpty" role="status"></div>
          <div id="search">
            <input
              type="text"
              class="ut-text-input ut-glass-surface mainScreen-translate-5"
              tabindex="-1"
              id="searchField"
            />
            <button type="button" class="ut-icon-button" data-size="sm" id="clearSearch"><i class="ut-close-icon" aria-hidden="true"></i></button>
          </div>

          <div id="searchMessage" hidden>
            <i class="fa-solid fa-magnifying-glass-minus searchMessageIcon"></i>
            <p class="searchMessageHeadline mainScreen-translate-1"></p>
            <p class="searchMessageSubhedline mainScreen-translate-2"></p>
          </div>

          <div id="settingsContainer">
            <div id="settingsContainerDefault"></div>
            <div id="settingsContainerSearch"></div>
          </div>
        </div>
`,
  optionsScreen: /*html*/ `
      <!-- Search -->
      <div id="search">
        <input
          type="text"
          class="ut-text-input ut-glass-surface mainScreen-translate-5"
          id="searchField"
        />
        <button type="button" class="ut-icon-button" data-size="sm" id="clearSearch"><i class="ut-close-icon" aria-hidden="true"></i></button>
      </div>
      <!-- Search -->

      <div class="secondLine">
        <div class="optionCategorySelector">
          <div
            class="activeCategory tabMenuGradient"
            id="activeCategoryButton"
          >
            <div id="activeCategoryButtonList"></div>
            <i class="fa-solid fa-chevron-down"></i>
          </div>
          <div class="categoryPickerPopup" id="categoryPickerList"></div>
        </div>
      </div>

      <!-- Search Message -->
      <div id="searchMessage" hidden>
        <i class="fa-solid fa-magnifying-glass-minus searchMessageIcon"></i>
        <p class="searchMessageHeadline mainScreen-translate-1"></p>
        <p class="searchMessageSubhedline mainScreen-translate-2"></p>
      </div>
      <!-- Disable Message -->

      <!-- Settings Container -->
      <div id="settingsContainer">
        <div id="settingsContainerDefault"></div>
        <div id="settingsContainerSearch"></div>
      </div>`,
  moreScreen: /*html*/ `
      <h2 class="ut-screen-title moreScreen-main-title"></h2>

        <div class="ut-disclosure-content" id="reviewLinksContainer" data-state="visible">
          <div class="ut-menu-list ut-settings-list">
            <a class="ut-menu-list__item ut-interactive" id="extraLinksButton" target="_blank" href="">
              <div class="ut-row__leading">
                <div class="ut-icon-tile">
                  <i class="fa-solid fa-star"></i>
                </div>
                <span class="moreTwoLineCopy"><span class="enjoy-untrap-title"></span><span class="leave-a-review"></span></span>
              </div>
              <div class="ut-row__trailing">
                <i class="fa-solid fa-up-right-from-square"></i>
              </div>
            </a>
            <a class="ut-menu-list__item ut-interactive" id="ideasBugsLink" target="_blank" href="https://untrap.app/support">
              <div class="ut-row__leading">
                <div class="ut-icon-tile">
                  <i class="fa-solid fa-message"></i>
                </div>
                <span class="moreTwoLineCopy"><span class="bugs-or-ideas-title"></span><span class="open-feedback-form"></span></span>
              </div>
              <div class="ut-row__trailing">
                <i class="fa-solid fa-up-right-from-square"></i>
              </div>
            </a>
          </div>
        </div>

        <div class="ut-disclosure-content" data-state="visible">
          <div class="ut-menu-list ut-settings-list">
            <a href="#importExportScreen" class="ut-menu-list__item ut-interactive" id="fromMoreToImportExport">
              <div class="ut-row__leading">
                <div class="ut-icon-tile">
                  <i class="fa-solid fa-clock-rotate-left"></i>
                </div>
                <span class="moreScreen-translate-34"></span>
              </div>
              <div class="ut-row__trailing">
                <i class="fa-solid fa-chevron-right"></i>
              </div>
            </a>

            <div class="ut-menu-list__item ut-interactive">
              <div class="ut-row__leading">
                <div class="ut-icon-tile">
                  <i class="fa-solid fa-palette"></i>
                </div>
                <span class="moreScreen-translate-35"></span>
              </div>
              <div class="ut-row__trailing">
                <select id="extensionThemeSelect">
                  <option
                    value="auto"
                    selected
                    class="moreScreen-translate-36"
                  ></option>
                  <option value="dark" class="moreScreen-translate-37"></option>
                  <option
                    value="light"
                    class="moreScreen-translate-38"
                  ></option>
                </select>
                <i class="fa-solid fa-chevron-right"></i>
              </div>
            </div>

            <div class="ut-menu-list__item ut-interactive">
              <div class="ut-row__leading">
                <div class="ut-icon-tile">
                  <i class="fa-solid fa-globe"></i>
                </div>
                <span class="moreScreen-translate-39"></span>
              </div>
              <div class="ut-row__trailing">
                <select id="extensionLanguageSelect">
                  <option value="auto" class="moreScreen-translate-40"></option>
                  <option value="ar">العربية</option>
                  <option value="ca">Català</option>
                  <option value="zh-CN">简体中文</option>
                  <option value="zh-TW">繁體中文</option>
                  <option value="hr">Hrvatski</option>
                  <option value="cs">Čeština</option>
                  <option value="da">Dansk</option>
                  <option value="nl">Nederlands</option>
                  <option value="en">English</option>
                  <option value="fi">Suomi</option>
                  <option value="fr">Français</option>
                  <option value="de">Deutsch</option>
                  <option value="el">Ελληνικά</option>
                  <option value="he">עִברִית</option>
                  <option value="hi">हिंदी</option>
                  <option value="hu">Magyar</option>
                  <option value="id">Bahasa Indonesia</option>
                  <option value="it">Italiano</option>
                  <option value="ja">日本語</option>
                  <option value="ko">한국어</option>
                  <option value="ms">Melayu</option>
                  <option value="nb">Norsk</option>
                  <option value="pl">Polski</option>
                  <option value="pt">Português</option>
                  <option value="ro">Română</option>
                  <option value="ru">Русский</option>
                  <option value="sk">Slovenčina</option>
                  <option value="es">Español</option>
                  <option value="sv">Svenska</option>
                  <option value="th">ไทย</option>
                  <option value="tr">Türkçe</option>
                  <option value="uk">Українська</option>
                  <option value="vi">Tiếng Việt</option>
                </select>
                <i class="fa-solid fa-chevron-right"></i>
              </div>
            </div>

            <button type="button"
              class="ut-menu-list__item ut-interactive onlyDesktop"
              id="fromMoreToShortcutsScreen"
            >
              <div class="ut-row__leading">
                <div class="ut-icon-tile">
                  <i class="fa-solid fa-keyboard"></i>
                </div>
                <span class="moreScreen-translate-20"></span>
              </div>
              <div class="ut-row__trailing">
                <i class="fa-solid fa-chevron-right"></i>
              </div>
            </button>
          </div>
        </div>

        <div class="ut-disclosure-content productLinksGroup" data-state="visible">
          <div class="ut-menu-list ut-settings-list">
            <button type="button"
              class="ut-menu-list__item ut-interactive"
              id="fromMoreToEcosystemScreen"
            >
              <div class="ut-row__leading">
                <div class="ut-icon-tile">
                  <i class="fa-solid fa-globe"></i>
                </div>
                <span class="everywhereSettingsCopy">
                  <span class="more-screen-untrap-anywhere"></span>
                  <span class="everywhere-settings-subtitle"></span>
                </span>
              </div>
              <div class="ut-row__trailing">
                <i class="fa-solid fa-chevron-right"></i>
              </div>
            </button>
            <button type="button"
              class="ut-menu-list__item ut-interactive"
              id="fromMoreToMyAppsScreen"
            >
              <div class="ut-row__leading">
                <div class="ut-icon-tile">
                  <i class="fa-solid fa-shapes"></i>
                </div>
                <span class="moreScreen-translate-41"></span>
              </div>
              <div class="ut-row__trailing">
                <i class="fa-solid fa-chevron-right"></i>
              </div>
            </button>
          </div>
        </div>
        

        <div class="ut-menu-list ut-settings-list moreUtilities">
          <button type="button" class="ut-menu-list__item" id="copyDiagnosticData">
            <span class="ut-row__leading"><span class="ut-icon-tile"><i class="fa-solid fa-file-lines"></i></span><span class="supportDiagnosticStatus" role="status" aria-live="polite" data-untrap-copy-text="support.copyDiagnostic"></span></span>
          </button>
          <button type="button" class="ut-menu-list__item" id="disableExtension" aria-haspopup="dialog" aria-controls="disableExtensionDialog" aria-expanded="false">
            <span class="ut-row__leading"><span class="ut-icon-tile"><i class="fa-solid fa-power-off"></i></span><span class="disableExtensionLabel" data-copy-key="extension.disableAction"></span></span>
          </button>
        </div>
        <footer class="moreFooter">
          <p class="moreVersion"></p>
          <p><a href="https://untrap.app/privacy/" target="_blank" rel="noopener" class="morePrivacy">Privacy Policy</a><span aria-hidden="true"> · </span><a href="https://untrap.app/tos/" target="_blank" rel="noopener" class="moreTerms">Terms of Use</a></p>
        </footer>
        <div class="disableExtensionFeature">
          <div
            class="ut-overlay disableExtensionOverlay"
            data-presentation="dialog"
            data-state="closed"
            aria-hidden="true"
            hidden
          >
            <div
              class="ut-overlay__backdrop"
              data-ut-overlay-dismiss
              aria-hidden="true"
            ></div>
            <section
              class="ut-surface disableExtensionDialog"
              id="disableExtensionDialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="disableExtensionDialogTitle"
              aria-describedby="disableExtensionDialogDescription"
              tabindex="-1"
            >
              <header class="ut-surface__header disableExtensionDialogHeader">
                <div class="ut-surface__heading">
                  <h2
                    class="ut-surface__title turnOff-modal-header-title"
                    id="disableExtensionDialogTitle"
                  ></h2>
                  <p
                    class="ut-surface__description turnOff-modal-header-description"
                    id="disableExtensionDialogDescription"
                  ></p>
                </div>

                <button
                  type="button"
                  class="ut-icon-button disableExtensionDialogClose"
                  data-purpose="close"
                  data-ut-overlay-close
                  data-untrap-copy-aria="common.close"
                  aria-label="Close"
                >
                  <span class="ut-close-icon" aria-hidden="true"></span>
                </button>
              </header>

              <div class="ut-surface__body disableExtensionDialogBody ut-stack-lg">
                <div class="ut-field">
                  <label for="disableExtensionDuration" class="ut-field__label turnOff-modal-body-select-title"></label>

                  <div class="ut-select-wrap disableExtensionSelect">
                    <select id="disableExtensionDuration" class="ut-select">
                      <option class="turnOffElement turn-off-forever-text" data-value="0"></option>
                      <option class="turnOffElement turn-off-10minutes-text" data-value="10" selected></option>
                      <option class="turnOffElement turn-off-20minutes-text" data-value="20"></option>
                      <option class="turnOffElement turn-off-30minutes-text" data-value="30"></option>
                      <option class="turnOffElement turn-off-1hour-text" data-value="60"></option>
                      <option class="turnOffElement turn-off-2hour-text" data-value="120"></option>
                      <option class="turnOffElement turn-off-3hour-text" data-value="180"></option>
                      <option class="turnOffElement turn-off-custom-text" data-value="-1"></option>
                    </select>
                  </div>

                  <div class="ut-field__control disableExtensionCustomDuration">
                    <input
                      type="number"
                      class="ut-input disableExtensionDurationInput number-input-placeholder"
                      value="15"
                      min="0"
                      step="1"
                      placeholder
                    />
                    <span class="disableExtensionDurationSuffix minute-text"></span>
                  </div>
                </div>

                <div class="disableExtensionInfo">
                  <div class="disableExtensionInfoCardSlot"></div>
                </div>
              </div>

              <footer
                class="ut-surface__footer ut-sticky-actions disableExtensionDialogFooter"
                data-columns="2"
              >
                <button
                  type="button"
                  class="ut-button cancel-button-text"
                  data-variant="secondary"
                  data-ut-overlay-close
                ></button>
                <button
                  type="button"
                  class="ut-button disable-untrap-action"
                  data-variant="primary"
                  id="disableExtensionButton"
                >Disable</button>
              </footer>
            </section>
          </div>

        </div>`,
  accountManagerScreen: /*html*/ `
      <div class="ut-screen__header">
        <div class="ut-screen__navigation">
          <button type="button" class="ut-icon-button backButton" data-variant="surface" data-purpose="back" aria-label="Back">
            <i class="fa-solid fa-chevron-left" aria-hidden="true"></i>
          </button>
          <h2 class="ut-screen-title accountManageScreen-translate-2"></h2>
        </div>
      </div>
      <div class="ut-screen__body">
        <section class="account-section" aria-labelledby="accountDetailsTitle">
          <div class="ut-section-header"><div class="ut-section-title-group">
            <h3 class="ut-section-title" data-emphasis="strong" id="accountDetailsTitle" data-account-copy="account"></h3>
            <p class="ut-section-description" data-account-copy="accountDescription"></p>
          </div></div>
          <div class="ut-field account-email-field">
            <input type="email" class="ut-text-input accountManageScreen-translate-4" id="accountManageEmail" aria-labelledby="accountDetailsTitle" disabled />
            <span class="ut-badge account-email-badge" data-variant="plus" aria-label="UnTrap Pro">Pro</span>
          </div>
        </section>
        <form class="updatePasswordForm account-section" aria-labelledby="accountPasswordTitle">
          <div class="ut-section-header"><div class="ut-section-title-group">
            <h3 class="ut-section-title" data-account-copy="passwordTitle" data-emphasis="strong" id="accountPasswordTitle"></h3>
            <p class="ut-section-description" data-account-copy="passwordDescription"></p>
          </div></div>
          <div class="account-password-fields">
            <div class="ut-field"><input type="password" class="ut-text-input ut-glass-surface" id="accountManageCurrentPassword" autocomplete="current-password" required /></div>
            <div class="ut-field"><input type="password" class="ut-text-input ut-glass-surface account-manage-screen-new-password" id="accountManageNewPassword" autocomplete="new-password" minlength="8" required /></div>
            <div class="ut-field"><input type="password" class="ut-text-input ut-glass-surface account-manage-screen-confirm-new-password" id="accountManageConfirmPassword" autocomplete="new-password" minlength="8" required /></div>
          </div>
          <p class="ut-field__error" id="updatePasswordError" role="alert" hidden></p>
          <p class="ut-field__success" id="updatePasswordSuccess" role="status" hidden></p>
          <button type="submit" class="ut-button accountManageScreen-translate-8" data-variant="primary" id="updatePasswordButton"></button>
        </form>
        <section class="account-section" aria-labelledby="accountActionsTitle">
          <div class="ut-section-header"><div class="ut-section-title-group">
            <h3 class="ut-section-title" data-emphasis="strong" id="accountActionsTitle" data-account-copy="actions"></h3>
            <p class="ut-section-description" data-account-copy="actionsDescription"></p>
          </div></div>
          <div class="account-action-list">
            <button type="button" class="ut-button account-action" data-variant="secondary" id="proLogOutButton">
              <span class="accountManageScreen-translate-9"></span><i class="fa-solid fa-chevron-right" aria-hidden="true"></i>
            </button>
            <button type="button" class="ut-button account-action" data-variant="destructive" id="deleteAccountButton">
              <span class="delete-account-text"></span><i class="fa-solid fa-chevron-right" aria-hidden="true"></i>
            </button>
          </div>
          <p class="ut-field__error" id="deleteAccountError" role="alert" hidden></p>
        </section>
      </div>`,
  proLoginScreen: /*html*/ `
      <div class="ut-screen__header">
        <div class="ut-screen__navigation">
          <button type="button" class="ut-icon-button backButton" data-variant="surface" data-purpose="back" aria-label="Back">
            <i class="fa-solid fa-chevron-left"></i>
          </button>
          
          <h2 class="ut-screen-title proLoginScreen-translate-2"></h2>
        </div>
      </div>

      <div class="ut-screen__body ut-screen-shell__content">
        <form class="logInForm ut-screen-shell__content">
          <div class="authFormContent">
          <div class="ut-form-surface">
            <div class="ut-form-row">
              <div class="ut-field">
                <input
                  type="email"
                  class="ut-text-input ut-glass-surface proLoginScreen-translate-3"
                  id="proLoginEmail"
                  required
                />
              </div>
            </div>
          </div>

          <div class="ut-form-surface">
            <div class="ut-form-row">
              <div class="ut-field" data-spacing="after">
                <input
                  type="password"
                  class="ut-text-input ut-glass-surface proLoginScreen-translate-4"
                  id="proLoginPassword"
                  required
                />
              </div>
            </div>
          </div>

          <button
            type="button"
            class="forgot-password-link-text ut-link-button"
            id="loginResetPasswordButton"
          ></button>

          <p class="ut-field__error" id="logInError"></p>
          </div>

          <div class="ut-sticky-actions authFormFooter">
            <div class="ut-screen__actions">
              <button
                type="submit"
                class="ut-button proLoginScreen-translate-7" data-variant="primary"
                id="logInButton"
              ></button>
            </div>

            <div class="ut-form-alternate-action">
              <span class="proLoginScreen-translate-5"></span>
              <button
                type="button"
                class="ut-link-button proLoginScreen-translate-6"
                id="proScreenNavigate"
              ></button>
            </div>
          </div>
        </form>
      </div>`,
  proSignUpScreen: /*html*/ `
      <div class="ut-screen__header">
        <div class="ut-screen__navigation">
          <button type="button" class="ut-icon-button backButton" data-variant="surface" data-purpose="back" aria-label="Back">
            <i class="fa-solid fa-chevron-left"></i>
          </button>
          
          <h2 class="ut-screen-title proSignUpScreen-translate-2"></h2>
        </div>
      </div>

      <div class="ut-screen__body ut-screen-shell__content">
        <form class="signUpForm ut-screen-shell__content">
          <div class="authFormContent">
          <div class="ut-form-surface">
            <div class="ut-form-row">
              <div class="ut-field">
                <input
                  type="email"
                  class="ut-text-input ut-glass-surface proSignUpScreen-translate-3"
                  id="proSignUpEmail"
                  required
                />
              </div>
            </div>
          </div>

          <div class="ut-form-surface">
            <div class="ut-form-row">
              <div class="ut-field">
                <input
                  type="password"
                  class="ut-text-input ut-glass-surface proSignUpScreen-translate-4"
                  id="proSignUpPassword"
                  minlength="8"
                  maxlength="72"
                  required
                />
              </div>
            </div>
          </div>

          <div class="ut-form-surface">
            <div class="ut-form-row">
              <div class="ut-field" data-spacing="after">
                <input
                  type="password"
                  class="ut-text-input ut-glass-surface sign-up-confirm-password"
                  id="proSignUpConfirmPassword"
                  minlength="8"
                  maxlength="72"
                  required
                />
              </div>
            </div>
          </div>

          <p class="ut-field__error" id="signUpError"></p>
          </div>

          <div class="ut-sticky-actions authFormFooter">
            <div class="ut-screen__actions">
              <button
                type="submit"
                class="ut-button proSignUpScreen-translate-5" data-variant="primary"
                id="signUpButton"
              ></button>
            </div>

            <div class="ut-form-alternate-action">
              <span class="proSignUpScreen-translate-6"></span>
              <button
                type="button"
                class="ut-link-button proSignUpScreen-translate-7"
                id="proScreenNavigate"
              ></button>
            </div>
          </div>
        </form>
      </div>`,
  resetPasswordScreen: /*html*/ `
      <div class="ut-screen__header">
        <div class="ut-screen__navigation">
         <button type="button" class="ut-icon-button backButton" data-variant="surface" data-purpose="back" aria-label="Back">
            <i class="fa-solid fa-chevron-left"></i>
          </button>
        
         <h2 class="ut-screen-title reset-password-title"></h2>
       </div>
      </div>

      <div class="ut-screen__body ut-screen-shell__content">
        <form class="resetPasswordForm ut-screen-shell__content">
          <div class="authFormContent">
            <div class="ut-form-surface">
              <div class="ut-form-row">
                <div class="ut-field">
                  <input
                    type="email"
                    class="ut-text-input ut-glass-surface reset-password-placeholder"
                    id="resetPasswordEmailInput"
                    required
                  />
                </div>
              </div>
            </div>

            <p class="ut-field__error" id="resetPasswordError"></p>
          </div>

          <div class="ut-sticky-actions authFormFooter">
            <div class="ut-screen__actions">
              <button
                type="submit"
                class="ut-button reset-password-title" data-variant="primary"
                id="submitResetPasswordButton"
              ></button>
            </div>

            <div class="ut-form-alternate-action">
              <span class="return-to-sign-in"></span>
              <button
                type="button"
                class="ut-link-button proLoginScreen-translate-7 backToLogin"
              ></button>
            </div>
          </div>
        </form>
      </div>`,
  resetPasswordSuccessfulScreen: /*html*/ `
      <div class="ut-screen__header">
        <div class="ut-screen__navigation">
          <button type="button" class="ut-icon-button backButton" data-variant="surface" data-purpose="back" aria-label="Back">
            <i class="fa-solid fa-chevron-left"></i>
          </button>
          
          <h2 class="ut-screen-title reset-password-title"></h2>

        </div>
      </div>

      <p class="reset-password-successful-text"></p>
      `,
  contentFilterScreen: /*html*/ `
      <h2 class="ut-screen-title content-filter-main-title"></h2>

      <div class="ut-screen__body ut-stack-lg">
        <div class="ut-form-surface ut-form-surface--flush ut-settings-list">
          <div class="ut-form-row">
            <div class="ut-option-row">
              <label class="ut-control-label" for="blocklistFilterEnableFilter">
                <span class="ut-option-row__label contentFilterEnabledLabel"></span>
                <span class="ut-switch">
                  <input class="ut-switch__input" type="checkbox" id="blocklistFilterEnableFilter" />
                  <span class="ut-switch__track"></span>
                </span>
              </label>
            </div>
          </div>
          <div class="ut-form-row">
            <div class="ut-option-row">
              <label class="ut-control-label" for="blocklistFilterContextButtons">
                <span class="ut-option-row__label contentFilterContextLabel"></span>
                <span class="ut-switch">
                  <input class="ut-switch__input" type="checkbox" id="blocklistFilterContextButtons" />
                  <span class="ut-switch__track"></span>
                </span>
              </label>
            </div>
          </div>
        </div>

        <div class="ut-segmented-control contentFilterTabs" data-content="text" role="tablist">
          <button
            type="button"
            class="ut-segmented-control__option contentFilterScreens-translate-8 firstContenFilterTab"
            role="tab"
            aria-selected="true"
            data-id="0"
            data-input=""
          ></button>
          <button
            type="button"
            class="ut-segmented-control__option contentFilterScreens-translate-9"
            role="tab"
            aria-selected="false"
            data-id="1"
            data-input=""
          ></button>
          <button
            type="button"
            class="ut-segmented-control__option contentFilterScreens-translate-10"
            role="tab"
            aria-selected="false"
            data-id="2"
            data-input=""
          ></button>
          <button
            type="button"
            class="ut-segmented-control__option contentFilterScreens-translate-11"
            role="tab"
            aria-selected="false"
            data-id="3"
            data-input=""
          ></button>
        </div>

        <section class="contentFilterAddSection ut-form-section" data-appearance="settings">
          <label class="ut-form-section__label" id="contentFilterAddLabel" for="contentFilterField"></label>
          <form class="filterAddWrapper ut-inline-actions">
            <input type="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"
              class="ut-text-input ut-form-control" data-appearance="settings" id="contentFilterField" aria-describedby="contentFilterSingleError" />
            <button type="submit" class="ut-icon-button" data-appearance="compact-utility" id="contentFilterFieldAddButton">
              <i class="fa-solid fa-plus" aria-hidden="true"></i>
            </button>
          </form>
          <p class="ut-field__error contentFilterError" id="contentFilterSingleError" role="alert" hidden></p>
          <div class="contentFilterBulk ut-textarea-field">
            <label class="contentFilterBulkLabel ut-visually-hidden" id="contentFilterBulkLabel" for="contentFilterBulkInput"></label>
            <div class="textAreaWrapper">
              <textarea id="contentFilterBulkInput" class="filterRulesWrapper ut-textarea ut-form-control" data-appearance="settings" aria-labelledby="contentFilterBulkLabel"
                autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"></textarea>
              <button type="button" class="contentFilterBulkAdd ut-button" data-variant="secondary" data-size="sm" disabled></button>
            </div>
          </div>
        </section>

        <section class="contentFilterRulesField ut-stack-md">
          <p class="ut-field__error contentFilterError contentFilterStorageError" role="alert" hidden></p>
          <div class="contentFilterLimitStatus" hidden>
            <span class="contentFilterLimitCount"></span>
            <span class="contentFilterLimitSeparator" aria-hidden="true">·</span>
            <button type="button" class="contentFilterLimitCta ut-link-button"></button>
          </div>
        </section>
      </div>`,
  scheduleLockedScreen: /*html*/ `
      <div class="ut-screen__body">
        <!-- Schedule Locked Message -->
        <div id="scheduleLockedMessage">
          <i class="fa-solid fa-hand scheduleLockedIcon"></i>
          <p
            class="scheduleLockedHeadline scheduleLockedScreen-translate-1"
          ></p>
          <p class="scheduleLockedSubhedline" id="scheduleBlockingDaysSpan"></p>
        </div>
        <!-- Schedule Locked Message -->
      </div>`,
  temporaryLockedScreen: /*html*/ `
      <div class="ut-screen__body">
        <!-- Temporary Locked Message -->
        <div id="temporaryLockedMessage">
          <i class="fa-solid fa-hand temporaryLockedIcon"></i>
          <p
            class="temporaryLockedHeadline temporaryLockedScreen-translate-1"
          ></p>
          <p
            class="temporaryLockedSubhedline temporaryLockedScreen-translate-2"
          ></p>
          <p class="temporaryLockedSubhedline" id="tempBlockingSpan"></p>
        </div>
        <!-- Temporary Locked Message -->
      </div>`,
  importExportScreen: /*html*/ `
      <div class="ut-screen__header"><div class="ut-screen__navigation">
        <button type="button" class="ut-icon-button backButton" data-variant="surface" data-purpose="back" aria-label="Back"><i class="fa-solid fa-chevron-left"></i></button>
        <h2 class="ut-screen-title" data-backup-copy="title"></h2>
      </div></div>
      <div class="ut-screen__body backupSections">
        <section class="backupSection">
          <h3 class="ut-section-title" data-emphasis="strong" data-backup-copy="exportTitle"></h3>
          <p class="ut-section-description" data-backup-copy="exportDescription"></p>
          <button type="button" class="ut-button" data-variant="secondary" data-appearance="page-action" id="exportSettingsButton" data-backup-copy="exportButton"></button>
          <p id="backupExportStatus" class="ut-field__error" role="status" hidden></p>
        </section>
        <section class="backupSection">
          <h3 class="ut-section-title" data-emphasis="strong"><label for="importSettingsTextField" data-backup-copy="importTitle"></label></h3>
          <p class="ut-section-description" id="backupImportDescription" data-backup-copy="importDescription"></p>
          <div class="ut-textarea-field"><textarea data-appearance="settings" class="ut-textarea ut-form-control ut-form-state" id="importSettingsTextField" aria-describedby="backupImportDescription backupImportStatus" spellcheck="false"></textarea></div>
          <p id="backupImportStatus" class="settingsBackupStatus ut-field__description" role="status" hidden></p>
          <button type="button" class="ut-button" data-variant="primary" id="importSettingsButton" data-backup-copy="importButton" disabled></button>
        </section>
        <section class="backupSection backupResetSection">
          <h3 class="ut-section-title" data-emphasis="strong" data-backup-copy="resetButton"></h3>
          <p class="ut-section-description" data-backup-copy="resetDescription"></p>
          <button type="button" class="ut-button" data-variant="secondary" data-appearance="destructive-secondary" id="resetSettingsButton" data-backup-copy="resetButton"></button>
          <p id="backupResetStatus" class="ut-field__error" role="alert" hidden></p>
        </section>
      </div>`,
  openingTimerWaitScreen: /*html*/ `
      <div class="ut-screen__body ut-stack-lg">
        <div id="question-section">
          <h1 id="openingTimerMessageDisplay"></h1>
        </div>
        <div id="loadContainer"></div>
      </div>`,
  plusPromoScreen: /*html*/ `
      <div class="ut-screen__header">
        <div class="ut-screen__navigation">
          <button type="button" class="ut-icon-button backButton" data-variant="surface" data-purpose="back" aria-label="Back">
            <i class="fa-solid fa-chevron-left"></i>
          </button>
          <h2 class="ut-screen-title">UnTrap Pro</h2>
        </div>
      </div>

      <div class="ut-screen__body ut-screen-shell__content">
        <div class="featuresList">
          <div class="featureRow">
            <div class="featureIcon" data-feature-icon="sparkles"></div>
            <div class="featureText">
              <p class="ut-section-title plus-screen-summary-feature-title"></p>
            </div>
          </div>

          <div class="featureRow">
            <div class="featureIcon" data-feature-icon="sliders"></div>
            <p class="ut-section-title plus-screen-exclusive-blocking-option-feature-title"></p>
          </div>

          <div class="featureRow">
            <div class="featureIcon" data-feature-icon="cloud"></div>
            <p class="ut-section-title plus-screen-sync-feature-title"></p>
          </div>

          <div class="featureRow">
            <div class="featureIcon" data-feature-icon="bolt"></div>
            <p class="ut-section-title plus-screen-get-faster-update-feature-title"></p>
          </div>

          <div class="featureRow">
            <div class="featureIcon" data-feature-icon="heart"></div>
            <p class="ut-section-title plus-screen-support-independent-development-feature-title"></p>
          </div>
        </div>

        <div class="ut-sticky-actions plusButtonWrapper">
          <p class="ut-field__error" id="plusPromoError" role="alert" hidden></p>
          <button type="button" class="ut-button plusPromoAction tryPlusForFree" data-variant="primary" data-size="lg" data-block>
            <span class="plus-promo-screen-try-to-plus"></span>
            <i class="fa-solid fa-arrow-right"></i>
          </button>
        </div>
      </div>`,
  shortcutsScreen: /*html*/ `
      <div class="ut-screen__header"><div class="ut-screen__navigation">
        <button type="button" class="ut-icon-button backButton" data-variant="surface" data-purpose="back" aria-label="Back"><i class="fa-solid fa-chevron-left"></i></button>
        <h2 class="ut-screen-title" data-shortcut-copy="title"></h2>
      </div></div>
      <div class="ut-screen__body shortcutsContent">
        <div class="ut-settings-list ut-menu-list">
          <button type="button" class="ut-menu-list__item shortcutRow" id="setHotkeyButton" aria-describedby="shortcutValue">
            <span class="shortcutIcon" aria-hidden="true"></span>
            <span class="shortcutLabel" data-shortcut-copy="label"></span>
            <span class="shortcutValue" id="shortcutValue"></span>
          </button>
        </div>
        <p class="ut-field__error" id="shortcutLoadError" role="status" hidden></p>
      </div>
      <div id="shortcutsModal" class="ut-overlay" data-presentation="dialog" data-state="closed" aria-hidden="true" hidden>
        <div class="ut-overlay__backdrop" aria-hidden="true"></div>
        <section class="ut-surface shortcutsCaptureDialog" role="dialog" aria-modal="true" aria-labelledby="shortcutsCaptureTitle" aria-describedby="shortcutsCaptureText" tabindex="-1">
          <div class="ut-surface__body">
            <h3 id="shortcutsCaptureTitle" data-shortcut-copy="set"></h3>
            <p id="shortcutsCaptureText" data-shortcut-copy="capture"></p>
            <p id="shortcutSaveError" class="ut-field__error" role="alert" hidden></p>
          </div>
          <div class="ut-dialog__actions">
            <button type="button" class="ut-button" data-variant="secondary" id="cancelShortcut" data-shortcut-copy="cancel"></button>
            <button type="button" class="ut-button" data-variant="secondary" data-appearance="destructive-secondary" id="clearHotKey" data-shortcut-copy="remove" hidden></button>
          </div>
        </section>
      </div>`,
  emailVerification: /*html*/ `
      <div class="verification-content-container">
        <div class="ut-screen__header">
          <div class="ut-screen__navigation">
            <button type="button" class="ut-menu-button backButton back-button-text" aria-label="Back">
            <i class="fa-solid fa-chevron-left"></i>
          </button>
            
            <h2 id="verificationCodeLabel" class="ut-screen-title emailVerification-translate-header"></h2>
          </div>
        </div>

        <div class="verification-text-container">
          <p class="emailVerification-translate-description"></p>
          <span class="verification-text"></span>
        </div>

        <div class="verification-input-container" id="verificationContainer" role="group" aria-labelledby="verificationCodeLabel">
          <input
            type="number"
            class="verification-input ut-form-control ut-form-state" inputmode="numeric" aria-label="1 / 6" aria-describedby="verificationError"
            maxlength="1"
            pattern="[0-9]"
            required
          />
          <input
            type="number"
            class="verification-input ut-form-control ut-form-state" inputmode="numeric" aria-label="2 / 6" aria-describedby="verificationError"
            maxlength="1"
            pattern="[0-9]"
            required
          />
          <input
            type="number"
            class="verification-input ut-form-control ut-form-state" inputmode="numeric" aria-label="3 / 6" aria-describedby="verificationError"
            maxlength="1"
            pattern="[0-9]"
            required
          />
          <input
            type="number"
            class="verification-input ut-form-control ut-form-state" inputmode="numeric" aria-label="4 / 6" aria-describedby="verificationError"
            maxlength="1"
            pattern="[0-9]"
            required
          />
          <input
            type="number"
            class="verification-input ut-form-control ut-form-state" inputmode="numeric" aria-label="5 / 6" aria-describedby="verificationError"
            maxlength="1"
            pattern="[0-9]"
            required
          />
          <input
            type="number"
            class="verification-input ut-form-control ut-form-state" inputmode="numeric" aria-label="6 / 6" aria-describedby="verificationError"
            maxlength="1"
            pattern="[0-9]"
            required
          />
        </div>

        <p class="ut-field__error" id="verificationError" role="alert"></p>

        <button
          type="button"
          class="ut-button emailVerification-translate-button-text" data-variant="primary"
          id="verifyEmail"
          disabled
        ></button>

        <p class="emailVerification-instraction-label ut-section-title ut-section-description"></p>

        <button
          type="button"
          class="ut-button emailVerification-translate-resend-code"
          data-variant="ghost"
          id="resendCode"
        ></button>
      </div>`,
  sessionFeaturesScreen: /*html*/ `
      <h2 class="ut-screen-title session-features-main-title" id="sessionFeaturesTitle"></h2>

      <ul class="ut-navigation-list" id="sessionFeaturesList" aria-labelledby="sessionFeaturesTitle"></ul>
    `,
  bypassPreventionScreen: /*html*/ `
    <h2 class="ut-screen-title bypassPreventionScreen-main-title" id="bypassPreventionTitle"></h2>

    <ul class="ut-navigation-list" id="bypassPreventionList" aria-labelledby="bypassPreventionTitle"></ul>`,

  openingTimerScreen: /*html*/ `
    <div class="ut-screen__header">
      <div class="ut-screen__navigation">
        <button type="button" class="ut-icon-button backButton" data-variant="surface" data-purpose="back" aria-label="Back">
            <i class="fa-solid fa-chevron-left"></i>
          </button>
        <h2 class="ut-screen-title openingTimerScreen-translate-2"></h2>
      </div>
    </div>

    <div class="ut-stack-lg">
      <div class="ut-form-section" id="attentionPromt">
        <div class="ut-section-header">
          <div class="ut-section-title-group">
            <div class="ut-section-title-inner">
              <p class="ut-section-title entry-attention-prompt-title" data-emphasis="strong"></p>
            </div>
            <p class="ut-section-description entry-extension-attention-prompt-sub-text"></p>
          </div>
        </div>

        <div>
          <textarea
            class="ut-textarea extension-entry-attention-default-text"
            autocomplete="off"
            autocorrect="off"
            autocapitalize="off"
            spellcheck="false"
            placeholder=""
          ></textarea>

          <div class="ut-field-meta">
            <div class="ut-field__error" hidden>
              <i class="fa-solid fa-triangle-exclamation"></i>
              <p class="ut-field-requirement"></p>
            </div>
            <div class="ut-field-counter">
              <p class="ut-field-counter__value">
                <span class="ut-field-counter__current">0</span><span>/1000</span>
                <span class="turnOff-modal-promt-description-static-text"></span>
              </p>
            </div>
          </div>
        </div>
      </div>

      <div class="ut-form-section" id="countDownTime">
        <div class="ut-section-header">
          <div class="ut-section-title-group">
            <div class="ut-section-title-inner">
              <p class="ut-section-title entryConfiramtionScreen-translate-3" data-emphasis="strong"></p>
            </div>
            <p class="entry-extension-countdown-sub-text ut-section-description"></p>
          </div>
        </div>
        <div class="ut-number-field" data-state="visible">
          <input type="number" class="ut-number-field__input ut-text-input ut-glass-surface" value="3" min="0" step="1" placeholder="0-300">
          <span class="ut-number-field__suffix seconds-text"></span>
        </div>
      </div>

      <div class="ut-form-section radioGroup ut-stack-md" id="preferLoader">
        <div class="ut-section-header">
          <div class="ut-section-title-group">
            <div class="ut-section-title-inner">
              <p class="ut-section-title entryConfiramtionScreen-translate-10" data-emphasis="strong"></p>
            </div>
          </div>
        </div>
        <div class="ut-radio-group ut-form-control" data-appearance="settings">
          <label class="ut-radio-row ut-form-state">
            <input type="radio" name="extensionEntryCountdownType" value="hidden" checked>
            <span class="ut-radio-row__indicator"></span>
            <div class="ut-stack-xs">
              <div class="ut-radio-row__label-group">
                <span class="ut-radio-row__label entry-countdown-none-text"></span>
              </div>
              <p class="ut-section-description entryConfiramtionScreen-translate-7"></p>
            </div>
          </label>
          <label class="ut-radio-row ut-form-state">
            <input type="radio" name="extensionEntryCountdownType" value="subtle">
            <span class="ut-radio-row__indicator"></span>
            <div class="ut-stack-xs">
              <div class="ut-radio-row__label-group"><span class="ut-radio-row__label subtle-text"></span><span class="ut-badge recommended-label" data-variant="recommended"></span></div>
              <p class="ut-section-description entryConfiramtionScreen-translate-8"></p>
            </div>
          </label>
          <label class="ut-radio-row ut-form-state">
            <input type="radio" name="extensionEntryCountdownType" value="detailed">
            <span class="ut-radio-row__indicator"></span>
            <div class="ut-stack-xs">
              <p class="ut-radio-row__label detailed-text"></p>
              <p class="ut-section-description entryConfiramtionScreen-translate-9"></p>
            </div>
          </label>
        </div>
      </div>

      <div class="ut-screen__actions ut-form-actions" id="extensionEntry-bottomButtons">
        <div class="ut-screen__actions-active ut-form-actions__active">
          <button
            type="button"
            class="ut-button openingTimerScreen-translate-destruct" data-appearance="text" data-tone="danger"
            id="extensionEntryDestructButton"
          ></button>
          <button
            type="button"
            class="ut-button openingTimerScreen-translate-update" data-variant="primary"
            id="extensionEntryUpdateButton"
          ></button>
        </div>
        <div class="ut-screen__actions-inactive">
          <button
            type="button"
            class="ut-button openingTimerScreen-translate-set" data-variant="primary"
            id="extensionEntrySetButton"
          ></button>
        </div>
      </div>
    </div>`,
  youtubeBlockingScheduleScreen: /*html*/ `
  <div class="ut-screen__header">
    <div class="ut-screen__navigation">
      <button type="button" class="ut-icon-button backButton" data-variant="surface" data-purpose="back" aria-label="Back">
            <i class="fa-solid fa-chevron-left"></i>
          </button>
      <h2 class="ut-screen-title youtubeBlockingScheduleScreen-translate-2"></h2>
    </div>
  </div>

  <div class="ut-screen-shell__content ut-stack-lg">
    <div class="scheduleGroupsWrapper" id="scheduleGroupsWrapper"></div>

    <p
      class="ut-field__error"
      id="youtubeBlockingScheduleError"
      role="alert"
    ></p>

    <div class="ut-screen__actions ut-sticky-actions ut-form-actions" id="youtubeBlockingSchedule-bottomButtons">
      <div class="ut-screen__actions-active ut-form-actions__active">
        <button
          type="button"
          class="ut-button youtubeBlockingScheduleScreen-translate-destruct" data-appearance="text" data-tone="danger"
          id="youtubeBlockingScheduleDestructButton"
        ></button>
        <button
          type="button"
          class="ut-button youtubeBlockingScheduleScreen-translate-update" data-variant="primary"
          id="youtubeBlockingScheduleUpdateButton"
        ></button>
      </div>
      <div class="ut-screen__actions-inactive">
        <button
          type="button"
          class="ut-button youtubeBlockingScheduleScreen-translate-submit" data-variant="primary"
          id="youtubeBlockingScheduleSetBlocking"
        ></button>
      </div>
    </div>
  </div>`,
  profileScreen: /*html*/ `
    <div>
      <h2 class="ut-screen-title accountManageScreen-translate-2"></h2>

      <div class="accountLogOutBlock ut-stack-lg">
        <button type="button" class="ut-action-card ut-navigation-card profileSetupAlert" id="plusSetupAlert" data-state="hidden">
          <span class="ut-action-card__leading">
            <i class="fa-solid fa-triangle-exclamation profileSetupAlert__icon"></i>
            <span class="ut-action-card__title ut-truncate plus-setup-attention-text"></span>
          </span>
          <span class="ut-action-card__trailing">
            <i class="fa-solid fa-chevron-right ut-action-card__chevron"></i>
          </span>
        </button>

        <div class="ut-menu-list ut-settings-list">
          <button type="button" class="ut-menu-list__item profileInfo ut-interactive">
            <div class="ut-row__leading">
              <div class="ut-icon-tile">
                <i class="fa-solid fa-user"></i>
              </div>
              <div class="ut-action-card__title-row">
                <span class="moreScreen-translate-account"></span>
                <span class="pro-badge ut-badge" data-variant="plus">Pro</span>
              </div>
            </div>
            <div class="ut-row__trailing">
              <p class="proLoginInfo_text" id="userLoginEmail"></p>
              <i class="fa-solid fa-chevron-right"></i>
            </div>
          </button>

          <label class="ut-menu-list__item ut-control-label cloudSyncDataWrapper" for="untrap_isCloudSyncingData">
            <div class="ut-row__leading">
              <div class="ut-icon-tile">
                <i class="fa-solid fa-cloud"></i>
              </div>
              <span class="moreScreen-translate-17"></span>
            </div>

            <span class="ut-switch">
              <input
                class="ut-switch__input"
                type="checkbox"
                id="untrap_isCloudSyncingData"
              />
              <span class="ut-switch__track"></span>
            </span>
          </label>

          <label class="ut-menu-list__item ut-control-label cloudSyncDataWrapper crossPlatformSyncRow" for="untrap_crossPlatformSync" id="crossPlatformSyncRow" hidden>
            <div class="ut-row__leading">
              <div class="ut-icon-tile">
                <i class="fa-solid fa-arrows-left-right"></i>
              </div>
              <span class="featureInfoWrapper">
                <span class="headline crossPlatformSyncTitle"></span>
                <span class="ut-field__description" id="crossPlatformSyncStatus"></span>
              </span>
            </div>

            <span class="ut-switch">
              <input
                class="ut-switch__input"
                type="checkbox"
                id="untrap_crossPlatformSync"
              />
              <span class="ut-switch__track"></span>
            </span>
          </label>
        </div>

        <section id="syncRecoveryCard" class="ut-panel" aria-labelledby="syncRecoveryTitle" hidden>
          <h3 id="syncRecoveryTitle" data-untrap-copy-text="sync.recoveryTitle"></h3>
          <p data-untrap-copy-text="sync.recoveryDescription"></p>
          <button type="button" class="ut-button" data-variant="primary" data-sync-recovery="local" data-untrap-copy-text="sync.recoveryLocal"></button>
          <button type="button" class="ut-button" data-variant="secondary" data-appearance="page-action" data-sync-recovery="cloud" data-untrap-copy-text="sync.recoveryCloud"></button>
          <p id="syncRecoveryFeedback" role="status" aria-live="polite"></p>
        </section>

        <section class="plusPromotionCard ut-panel" aria-labelledby="profilePlusTitle">
          <div class="plusPromotionHeader">
            <div>
              <h3 class="pro-block-want-more-header" id="profilePlusTitle">UnTrap Pro</h3>
              <p class="subheader pro-block-want-more-subheader"></p>
            </div>

            <div class="plusPromotionMark" aria-hidden="true">
              <i class="fa-solid fa-wand-magic-sparkles"></i>
            </div>
          </div>

          <div class="plusPromotionBenefits">
            <div class="plusPromotionBenefit">
              <i class="fa-solid fa-circle-check" aria-hidden="true"></i>
              <span class="plus-screen-summary-feature-title"></span>
            </div>

            <div class="plusPromotionBenefit">
              <i class="fa-solid fa-circle-check" aria-hidden="true"></i>
              <span class="plus-screen-exclusive-blocking-option-feature-title"></span>
            </div>

            <div class="plusPromotionBenefit">
              <i class="fa-solid fa-circle-check" aria-hidden="true"></i>
              <span class="plus-screen-sync-feature-title"></span>
            </div>

            <div class="plusPromotionBenefit">
              <i class="fa-solid fa-circle-check" aria-hidden="true"></i>
              <span class="plus-screen-get-faster-update-feature-title"></span>
            </div>

            <div class="plusPromotionBenefit">
              <i class="fa-solid fa-circle-check" aria-hidden="true"></i>
              <span class="plus-screen-support-independent-development-feature-title"></span>
            </div>
          </div>

          <button class="ut-button plusPromotionCta" data-variant="primary" data-size="lg" data-block id="profilePlusCta" type="button">
            <span class="plus-promo-screen-try-to-plus"></span>
            <i class="fa-solid fa-arrow-right" aria-hidden="true"></i>
          </button>
        </section>
      </div>
    </div>
      
  `,
  youtubeBlockTemporaryScreen: /*html*/ `
  <div class="ut-screen__header">
    <div class="ut-screen__navigation">
      <button type="button" class="ut-icon-button backButton" data-variant="surface" data-purpose="back" aria-label="Back">
            <i class="fa-solid fa-chevron-left"></i>
          </button>
      <h2 class="ut-screen-title youtubeBlockingTemporaryScreen-translate-2"></h2>
    </div>
  </div>

  <div class="ut-screen__body ut-screen-shell__content ut-stack-lg">
    <section class="temporaryBlockDurationCard ut-form-section" data-appearance="settings">
      <p class="ut-form-section__label" id="temporaryDurationLabel"></p>
      <div class="temporaryBlockDurationPresets ut-segmented-control" data-appearance="embedded" role="group" aria-labelledby="temporaryDurationLabel">
        <button type="button" class="temporaryBlockDurationPreset ut-segmented-control__option" data-appearance="schedule" data-duration-minutes="25" aria-pressed="false">25 min</button>
        <button type="button" class="temporaryBlockDurationPreset ut-segmented-control__option" data-appearance="schedule" data-duration-minutes="60" aria-pressed="false">1 hr</button>
        <button type="button" class="temporaryBlockDurationPreset ut-segmented-control__option" data-appearance="schedule" data-duration-minutes="1440" aria-pressed="false">24 hrs</button>
        <button type="button" class="temporaryBlockDurationPreset temporaryBlockDurationCustomButton ut-segmented-control__option" data-appearance="schedule" data-duration-custom aria-pressed="false">
          <span class="temporaryBlockCustomLabel"></span>
        </button>
      </div>

    </section>
    <section class="temporaryBlockCustomField ut-form-section" data-appearance="settings" hidden>
      <p class="ut-form-section__label" id="temporaryCustomDurationLabel"></p>
      <div class="temporaryBlockCustomInputs" role="group" aria-labelledby="temporaryCustomDurationLabel">
        <label class="temporaryBlockCustomPart">
          <span class="ut-visually-hidden">Hours</span>
          <span class="ut-number-field" data-state="visible">
            <input
              type="number"
              class="ut-number-field__input ut-text-input ut-glass-surface"
              id="temporaryBlockingCustomHours"
              min="0"
              max="24"
              step="1"
              inputmode="numeric"
              aria-describedby="temporaryDurationError"
            >
            <span class="ut-number-field__suffix" aria-hidden="true">h</span>
          </span>
        </label>
        <label class="temporaryBlockCustomPart">
          <span class="ut-visually-hidden">Minutes</span>
          <span class="ut-number-field" data-state="visible">
            <input
              type="number"
              class="ut-number-field__input ut-text-input ut-glass-surface"
              id="temporaryBlockingCustomMinutes"
              min="0"
              max="59"
              step="1"
              inputmode="numeric"
              aria-describedby="temporaryDurationError"
            >
            <span class="ut-number-field__suffix" aria-hidden="true">m</span>
          </span>
        </label>
      </div>
      <p class="ut-validation-message" id="temporaryDurationError" hidden aria-live="polite"></p>
      <input type="hidden" id="temporaryBlockingDuration">
    </section>

    <div class="ut-screen__actions ut-sticky-actions ut-form-actions" id="youtubeBlockingTemporary-bottomButtons">
      <div class="ut-screen__actions-active ut-form-actions__active">
        <button
          type="button"
          class="ut-button youtubeBlockingTemporaryScreen-translate-destruct" data-appearance="text" data-tone="danger"
          id="youtubeBlockingTemporaryDestructButton"
        ></button>
        <button
          type="button"
          class="ut-button youtubeBlockingTemporaryScreen-translate-update" data-variant="primary"
          id="youtubeBlockingTemporaryUpdateButton"
        ></button>
      </div>
      <div class="ut-screen__actions-inactive">
        <button
          type="button"
          class="ut-button youtubeBlockingTemporaryScreen-translate-submit" data-variant="primary"
          id="startTemporaryBlockSession"
        ></button>
      </div>
    </div>
  </div>
  `,
  youtubeEntryConfirmationScreen: /*html*/ `
  <div class="ut-screen__header">
    <div class="ut-screen__navigation">
      <button type="button" class="ut-icon-button backButton" data-variant="surface" data-purpose="back" aria-label="Back">
            <i class="fa-solid fa-chevron-left"></i>
          </button>

      <h2 class="ut-screen-title entryConfiramtionScreen-translate-1"></h2>
    </div>
  </div>

  <div class="ut-stack-lg ut-screen-shell__content">
    <div class="ut-form-section" data-appearance="settings" id="attentionPromt">
      <div class="ut-section-header">
        <div class="ut-section-title-group">
          <div class="ut-section-title-inner">
            <p id="entryAttentionTextLabel" class="ut-section-title ut-form-section__label entry-attention-prompt-title" data-emphasis="strong"></p>
          </div>
          <p id="entryAttentionTextDescription" class="ut-section-description ut-form-section__description entry-attention-prompt-sub-text"></p>
        </div>
      </div>
      <div class="ut-textarea-field">
        <textarea id="entryAttentionText" class="ut-textarea ut-form-control ut-form-state"
          data-appearance="settings" maxlength="1000" autocomplete="off"
          autocorrect="off" autocapitalize="off" spellcheck="false"
          aria-labelledby="entryAttentionTextLabel" aria-describedby="entryAttentionTextDescription"></textarea>
      </div>
    </div>

    <div class="ut-form-section" data-appearance="settings" id="countDownTime">
      <div class="ut-section-header">
        <div class="ut-section-title-group">
          <div class="ut-section-title-inner">
            <p id="countdownDurationLabel" class="ut-section-title ut-form-section__label entryConfiramtionScreen-translate-3" data-emphasis="strong"></p>
          </div>
          <p id="countdownDurationDescription" class="entryConfiramtionScreen-translate-5 ut-section-description ut-form-section__description"></p>
        </div>
      </div>
      <div class="ut-number-field ut-form-control ut-form-state" data-state="visible" data-appearance="settings">
        <input type="number" class="ut-number-field__input ut-text-input" value="3" min="0" step="1" placeholder="0-300" aria-labelledby="countdownDurationLabel" aria-describedby="countdownDurationDescription countdownDurationUnit">
        <span class="ut-number-field__steppers">
          <button type="button" data-number-step="1" aria-label="+1" tabindex="-1"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 10 4-4 4 4"/></svg></button>
          <button type="button" data-number-step="-1" aria-label="−1" tabindex="-1"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg></button>
        </span>
        <span id="countdownDurationUnit" class="ut-number-field__suffix seconds-text"></span>
      </div>
    </div>

    <div class="ut-form-section radioGroup ut-stack-md" data-appearance="settings" id="preferLoader">
      <div class="ut-section-header">
        <div class="ut-section-title-group">
          <div class="ut-section-title-inner">
            <p id="countdownTypeLabel" class="ut-section-title ut-form-section__label entryConfiramtionScreen-translate-10" data-emphasis="strong"></p>
          </div>
        </div>
      </div>
      <div class="ut-radio-group ut-form-control" data-appearance="settings" role="radiogroup" aria-labelledby="countdownTypeLabel">
        <label class="ut-radio-row ut-form-state">
          <input type="radio" name="countdownType" aria-labelledby="countdown-hidden-title" aria-describedby="countdown-hidden-description" value="hidden" checked>
          <span class="ut-radio-row__indicator"></span>
          <div class="ut-stack-xs">
              <div class="ut-radio-row__label-group">
                <span id="countdown-hidden-title" class="ut-radio-row__label entry-countdown-none-text"></span>
              </div>
              <p id="countdown-hidden-description" class="ut-section-description entryConfiramtionScreen-translate-7"></p>
          </div>

        </label>
        <label class="ut-radio-row ut-form-state">
          <input type="radio" name="countdownType" aria-labelledby="countdown-subtle-title" aria-describedby="countdown-subtle-description" value="subtle" >
          <span class="ut-radio-row__indicator"></span>
          <div class="ut-stack-xs">
            <div class="ut-radio-row__label-group"><span id="countdown-subtle-title" class="ut-radio-row__label subtle-text"></span><span class="ut-badge recommended-label" data-variant="recommended"></span></div>
            <p id="countdown-subtle-description" class="ut-section-description entryConfiramtionScreen-translate-8"></p>
          </div>

        </label>
        <label class="ut-radio-row ut-form-state">
          <input type="radio" name="countdownType" aria-labelledby="countdown-detailed-title" aria-describedby="countdown-detailed-description" value="detailed">
          <span class="ut-radio-row__indicator"></span>
          <div class="ut-stack-xs">
            <p id="countdown-detailed-title" class="ut-radio-row__label detailed-text"></p>
            <p id="countdown-detailed-description" class="ut-section-description entryConfiramtionScreen-translate-9"></p>
          </div>
        </label>
      </div>
    </div>

    <label class="ut-toggle-row ut-form-control ut-form-state" data-appearance="settings" for="entryConfirmationPromtToggle">
      <span class="ut-toggle-row__label entry-add-promt-to-confirmation-check"></span>
      <span class="ut-switch">
        <input class="ut-switch__input" type="checkbox" id="entryConfirmationPromtToggle" />
        <span class="ut-switch__track"></span>
      </span>
    </label>

    <div class="ut-form-section ut-dependent-section" data-appearance="settings" id="confirmActionPromt" hidden>
      <div class="ut-section-header">
        <div class="ut-section-title-group">
          <div class="ut-section-title-inner">
            <p id="entryConfirmationTextLabel" class="ut-section-title ut-form-section__label entry-confirmation-text-title" data-emphasis="strong"></p>
          </div>
          <p id="entryConfirmationTextDescription" class="ut-section-description ut-form-section__description entry-confirmation-text-description"></p>
        </div>
      </div>
      <div class="ut-textarea-field">
        <textarea id="entryConfirmationText" class="ut-textarea ut-form-control ut-form-state"
          data-appearance="settings" maxlength="1000" autocomplete="off"
          autocorrect="off" autocapitalize="off" spellcheck="false"
          aria-labelledby="entryConfirmationTextLabel" aria-describedby="entryConfirmationTextDescription"></textarea>
      </div>
    </div>

  </div>
    <div class="ut-screen__actions ut-sticky-actions ut-form-actions" id="entryConfirmation-bottomButtons">
      <div class="ut-screen__actions-active ut-form-actions__active">
        <button type="button" class="ut-button openingTimerScreen-translate-destruct" data-appearance="text" data-tone="danger" id="entryConfirmationDestructButton"></button>
        <button type="button" class="ut-button openingTimerScreen-translate-update" data-variant="primary" id="entryConfirmationUpdateButton"></button>
      </div>
      <div class="ut-screen__actions-inactive">
        <button type="button" class="ut-button openingTimerScreen-translate-set" data-variant="primary" id="entryConfirmationSetButton"></button>
      </div>
    </div>`,
  youtubeSessionDurationScreen: /*html*/ `
  <div class="ut-screen__header">
    <div class="ut-screen__navigation">
      <button type="button" class="ut-icon-button backButton" data-variant="surface" data-purpose="back" aria-label="Back">
            <i class="fa-solid fa-chevron-left"></i>
          </button>

      <h2 class="ut-screen-title sessionDurationScreen-translate-1"></h2>
    </div>
  </div>

  <div class="ut-stack-lg">
    <div class="ut-form-section" id="skipCooldownPromt">
      <div class="ut-section-header">
        <div class="ut-section-title-group">
          <div class="ut-section-title-inner">
            <p class="ut-section-title skip-cooldown-text-area-title" data-emphasis="strong"></p>
          </div>
          <p class="skip-cooldown-text-area-sub-text ut-section-description"></p>
        </div>
      </div>

      <div>
        <textarea
          class="ut-textarea session-duration-text-by-default"
          autocomplete="off"
          autocorrect="off"
          autocapitalize="off"
          spellcheck="false"
          placeholder=""
        ></textarea>

        <div class="ut-field-meta">
          <div class="ut-field__error" hidden>
            <i class="fa-solid fa-triangle-exclamation"></i>
            <p
              class="ut-field-requirement"
            ></p>
          </div>
          <div class="ut-field-counter">
            <p class="ut-field-counter__value">
              <span class="ut-field-counter__current">0</span><span>/1000</span>
              <span class="turnOff-modal-promt-description-static-text"></span>
            </p>
          </div>
        </div>
      </div>

    </div>

    <div class="ut-form-section" id="defaultSessionDuration">
      <div class="ut-section-header">
        <div class="ut-section-title-group">
          <div class="ut-section-title-inner">
            <p class="ut-section-title sessionDurationScreen-translate-3" data-emphasis="strong"></p>
          </div>
          <p class="sessionDurationScreen-translate-4 ut-section-description"></p>
        </div>
      </div>
      <div class="ut-number-field" data-state="visible">
        <input type="number" class="ut-number-field__input ut-text-input ut-glass-surface sessionDurationScreen-translate-session-default-duration-placeholder" value="20" min="0" step="1" placeholder="">
        <span class="ut-number-field__suffix minute-text"></span>
      </div>
    </div>

    <div class="ut-form-section" id="defaultCooldownDuration">
      <div class="ut-section-header">
        <div class="ut-section-title-group">
          <div class="ut-section-title-inner">
            <p class="ut-section-title sessionDurationScreen-translate-5" data-emphasis="strong"></p>
          </div>
          <p class="sessionDurationScreen-translate-6 ut-section-description"></p>
        </div>
      </div>
      <div class="ut-number-field" data-state="visible">
        <input type="number" class="ut-number-field__input ut-text-input ut-glass-surface" value="5" min="0" step="1" placeholder="0-1440">
        <span class="ut-number-field__suffix minute-text"></span>
      </div>
    </div>

    <div class="ut-form-section" id="defaultSessionTimeout">
      <div class="ut-section-header">
        <div class="ut-section-title-group">
          <div class="ut-section-title-inner">
            <p class="ut-section-title sessionDurationScreen-translate-7" data-emphasis="strong"></p>
          </div>
          <p class="sessionDurationScreen-translate-8 ut-section-description"></p>
        </div>
      </div>
      <div class="ut-number-field" data-state="visible">
        <input type="number" class="ut-number-field__input ut-text-input ut-glass-surface" value="15" min="1" step="1" placeholder="1-120">
        <span class="ut-number-field__suffix minute-text"></span>
      </div>
    </div>

    <div class="ut-screen__actions ut-form-actions" id="sessionDuration-bottomButtons">
      <div class="ut-screen__actions-active ut-form-actions__active">
        <button type="button" class="ut-button openingTimerScreen-translate-destruct" data-appearance="text" data-tone="danger" id="sessionDurationDestructButton"></button>
        <button type="button" class="ut-button  openingTimerScreen-translate-update" data-variant="primary" id="sessionDurationUpdateButton"></button>
      </div>
      <div class="ut-screen__actions-inactive">
        <button type="button" class="ut-button  openingTimerScreen-translate-set" data-variant="primary" id="sessionDurationSetButton"></button>
      </div>
    </div>
  </div>`,
  myAppsScreen: /*html*/ `
    <div class="ut-screen__header">
      <div class="ut-screen__navigation">
        <button type="button" class="ut-icon-button backButton" data-variant="surface" data-purpose="back" aria-label="Back">
          <i class="fa-solid fa-chevron-left"></i>
        </button>
        <h2 class="ut-screen-title moreScreen-translate-41"></h2>
      </div>
    </div>

    <div class="ut-screen__body">
      <div class="myAppsList ut-menu-list ut-settings-list" id="myAppsList"></div>
    </div>`,
  ecosystemScreen: /*html*/ `
    <div class="ut-screen__header">
      <div class="ut-screen__navigation">
        <button type="button" class="ut-icon-button backButton" data-variant="surface" data-purpose="back" aria-label="Back">
            <i class="fa-solid fa-chevron-left"></i>
          </button>
        <div class="ecosystemHeading">
          <h2 class="ut-screen-title more-screen-untrap-anywhere"></h2>
          <p class="ut-section-description ecosystemScreen-translate-subtitle"></p>
        </div>
      </div>
    </div>

    <div class="ut-screen__body">
      <div class="ecosystemBrowserGroup ut-settings-list" id="ecosystemBrowserList"></div>
    </div>`,
};
