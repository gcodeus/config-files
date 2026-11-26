/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

(function () {
  "use strict";

  // Removing a pending script element does not guarantee that its already
  // downloaded body cannot run. Recheck the current feature state in this world.
  if (document.documentElement?.getAttribute("data-untrap-skip-ads-enabled") !== "true") return;
  if (HTMLDivElement.prototype.skipAdsClickListener !== undefined) return;
  const nativeRemove = HTMLDivElement.prototype.removeEventListener;
  const callbacks = new WeakMap();
  const captureOf = options => typeof options === "boolean" ? options : Boolean(options?.capture);
  function wrappersFor(target, listener) {
    let listeners = callbacks.get(target);
    if (!listeners) { listeners = new WeakMap(); callbacks.set(target, listeners); }
    let wrappers = listeners.get(listener);
    if (!wrappers) { wrappers = new Map(); listeners.set(listener, wrappers); }
    return wrappers;
  }
  HTMLDivElement.prototype.skipAdsClickListener =
    HTMLDivElement.prototype.addEventListener;
  HTMLDivElement.prototype.addEventListener = function (
    type,
    listener,
    options
  ) {
    if (
      type === "click" &&
      typeof this === "object" &&
      this.nodeType === Node.ELEMENT_NODE &&
      this.nodeName === "DIV" &&
      this.id !== "trigger" &&
      typeof listener === "function"
    ) {
      const wrappers = wrappersFor(this, listener);
      const capture = captureOf(options);
      let callback = wrappers.get(capture);
      if (!callback) callback = function (event) {
        if (
          document.documentElement?.getAttribute(
            "data-untrap-skip-ads-enabled"
          ) !== "true"
        ) {
          listener.call(this, event);
          return;
        }

        const temp = {
          isTrusted: true,
          type: "click",
          bubbles: event.bubbles,
          cancelable: event.cancelable,
          composed: event.composed,
          composedPath: function () {
            return event.composedPath();
          },
          defaultPrevented: event.defaultPrevented,
          eventPhase: event.eventPhase,
          srcElement: event.srcElement,
          timeStamp: event.timeStamp,
          currentTarget: event.currentTarget,
          target: event.target,
          stopImmediatePropagation: function () {
            event.stopImmediatePropagation();
          },
          stopPropagation: function () {
            event.stopPropagation();
          },
          preventDefault: function () {
            event.preventDefault();
          },
        };
        listener.call(this, temp);
      };
      wrappers.set(capture, callback);
      HTMLDivElement.prototype.skipAdsClickListener.call(
        this,
        type,
        callback,
        options
      );
      return;
    }
    HTMLDivElement.prototype.skipAdsClickListener.apply(this, arguments);
  };

  HTMLDivElement.prototype.removeEventListener = function (type, listener, options) {
    const callback = type === "click" && typeof listener === "function"
      ? callbacks.get(this)?.get(listener)?.get(captureOf(options))
      : null;
    if (callback) nativeRemove.call(this, type, callback, options);
    // A listener may predate the hook, or have been registered while the
    // element had an excluded identity. Preserve native removal in both cases.
    return nativeRemove.call(this, type, listener, options);
  };

  Object.defineProperty(HTMLDivElement.prototype.addEventListener, "name", {
    configurable: true,
    value: "addEventListener",
  });

  HTMLDivElement.prototype.addEventListener.toString = function () {
    return HTMLDivElement.prototype.skipAdsClickListener.toString();
  };

  Object.defineProperty(
    HTMLDivElement.prototype.addEventListener.toString,
    "name",
    { configurable: true, value: "toString" }
  );
})();
