// 这里存放本地图标，在 src/layout/index.vue 文件中加载，避免在首启动加载
import { addIcon } from "@iconify/vue/dist/offline";
import { MENU_ICONS } from "@/utils/menuIcons";
// @iconify-icons/ri
import Dashboard3Line from "@iconify-icons/ri/dashboard-3-line";
import HistoryLine from "@iconify-icons/ri/history-line";
import TrophyLine from "@iconify-icons/ri/trophy-line";
import Gift2Line from "@iconify-icons/ri/gift-2-line";
import Settings3Line from "@iconify-icons/ri/settings-3-line";
import TaskLine from "@iconify-icons/ri/task-line";
import BarChartBoxLine from "@iconify-icons/ri/bar-chart-box-line";
import Search from "@iconify-icons/ri/search-line";
import InformationLine from "@iconify-icons/ri/information-line";

/**
 * 已注册到本地的图标名。
 * useRenderIcon 会优先用离线组件渲染这些图标，避免依赖 api.iconify.design：
 * 部分设备（如 Mac / Safari）或内网环境访问不到在线 Iconify 接口时，菜单图标会空白。
 */
export const OFFLINE_ICON_NAMES = new Set<string>();

function registerLocalIcon(name: string, data: any) {
  addIcon(name, data);
  OFFLINE_ICON_NAMES.add(name);
}

// 投票：Ripple 图标集暂时没有 vote 图标，这里本地注册 Material Design 的选票箱图标（mdi:vote-outline）
const VoteOutline = {
  width: 24,
  height: 24,
  body: '<path fill="currentColor" d="m18 13l3 3v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4l3-3h.83l2 2H6.78L5 17h14l-1.77-2h-1.91l2-2zm1 7v-1H5v1zm-7.66-5l-4.95-4.93a.996.996 0 0 1 0-1.41l6.37-6.37a.975.975 0 0 1 1.4.01l4.95 4.95c.39.39.39 1.02 0 1.41L12.75 15a.96.96 0 0 1-1.41 0m2.12-10.59L8.5 9.36l3.55 3.54L17 7.95z"/>'
};

// 侧边栏菜单图标（统一线性风格）
registerLocalIcon(MENU_ICONS.dashboard, Dashboard3Line);
registerLocalIcon(MENU_ICONS.history, HistoryLine);
registerLocalIcon(MENU_ICONS.rank, TrophyLine);
registerLocalIcon(MENU_ICONS.redeem, Gift2Line);
registerLocalIcon(MENU_ICONS.vote, VoteOutline);
registerLocalIcon(MENU_ICONS.admin, Settings3Line);
registerLocalIcon(MENU_ICONS.task, TaskLine);
registerLocalIcon(MENU_ICONS.esg, BarChartBoxLine);

// 其他本地图标
registerLocalIcon("ri:search-line", Search);
registerLocalIcon("ri:information-line", InformationLine);
