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

// 侧边栏菜单图标（统一 Ripple 线性风格）
registerLocalIcon(MENU_ICONS.dashboard, Dashboard3Line);
registerLocalIcon(MENU_ICONS.history, HistoryLine);
registerLocalIcon(MENU_ICONS.rank, TrophyLine);
registerLocalIcon(MENU_ICONS.redeem, Gift2Line);
registerLocalIcon(MENU_ICONS.admin, Settings3Line);
registerLocalIcon(MENU_ICONS.task, TaskLine);
registerLocalIcon(MENU_ICONS.esg, BarChartBoxLine);

// 其他本地图标
registerLocalIcon("ri:search-line", Search);
registerLocalIcon("ri:information-line", InformationLine);
