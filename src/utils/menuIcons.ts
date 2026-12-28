/**
 * 侧边栏菜单图标：统一使用 Ripple 线性图标，视觉风格保持一致。
 * 这些图标同时在 `src/components/ReIcon/src/offlineIcon.ts` 注册到本地，
 * 不依赖在线 Iconify 接口，避免 Mac / 内网环境下菜单图标空白。
 */
export const MENU_ICONS = {
  dashboard: "ri:dashboard-3-line",
  history: "ri:history-line",
  rank: "ri:trophy-line",
  redeem: "ri:gift-2-line",
  vote: "mdi:vote-outline",
  admin: "ri:settings-3-line",
  task: "ri:task-line",
  esg: "ri:bar-chart-box-line"
};
