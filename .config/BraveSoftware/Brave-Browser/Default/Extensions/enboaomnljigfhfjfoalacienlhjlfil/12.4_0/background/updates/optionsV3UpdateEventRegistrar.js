/**
 * UnTrap for YouTube
 * Copyright © 2026 Yevhen Tretiakov. All rights reserved.
 *
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use is strictly prohibited.
 */

export function registerOptionsV3UpdateEvents({ browserApi, service }) {
  const restore = (context) => {
    void service.restore().catch((error) => {
      console.error(`Options Domain v3 ${context} failed:`, error);
    });
  };

  browserApi.alarms?.onAlarm?.addListener((alarm) => {
    if (alarm.name !== service.alarmName) return;
    void service.check().catch((error) => {
      console.error("Options Domain v3 update failed:", error);
    });
  });
  browserApi.runtime.onInstalled.addListener(() => restore("install schedule"));
  browserApi.runtime.onStartup?.addListener(() => restore("startup schedule"));
  if (browserApi.alarms?.create) restore("schedule restore");
}
