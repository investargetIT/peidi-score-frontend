// import "@/utils/sso";
import Cookies from "js-cookie";
import { getConfig } from "@/config";
import NProgress from "@/utils/progress";
import { buildHierarchyTree } from "@/utils/tree";
import remainingRouter from "./modules/remaining";
import { useMultiTagsStoreHook } from "@/store/modules/multiTags";
import { usePermissionStoreHook } from "@/store/modules/permission";
import { isUrl, openLink, isAllEmpty } from "@pureadmin/utils";
import {
  ascending,
  getTopMenu,
  initRouter,
  isOneOfArray,
  getHistoryMode,
  findRouteByPath,
  handleAliveRoute,
  formatTwoStageRoutes,
  formatFlatteningRoutes
} from "./utils";
import {
  type Router,
  createRouter,
  type RouteRecordRaw,
  type RouteComponent
} from "vue-router";
import {
  type DataInfo,
  getUserInfo,
  hasLoginSession,
  removeToken,
  multipleTabsKey
} from "@/utils/auth";
import {
  UNLOGIN_URL_KEY,
  loginWithRememberedCreds,
  redirectToWebLogin
} from "@/utils/portalLogin";
import { canAccessRedeem, canAccessVote } from "@/utils/permissionSettings";
import { MENU_ICONS } from "@/utils/menuIcons";
import i18n from "@/plugins/i18n";
const { t } = i18n.global;

import pdIcon from "../assets/png/prodIcon.png";
import priceIcon from "../assets/png/priceIcon.png";
import suplierIcon from "../assets/png/suplierIcon.png";

/** 自动导入全部静态路由，无需再手动引入！匹配 src/router/modules 目录（任何嵌套级别）中具有 .ts 扩展名的所有文件，除了 remaining.ts 文件
 * 如何匹配所有文件请看：https://github.com/mrmlnc/fast-glob#basic-syntax
 * 如何排除文件请看：https://cn.vitejs.dev/guide/features.html#negative-patterns
 */
const modules: Record<string, any> = import.meta.glob(
  ["./modules/**/*.ts", "!./modules/**/remaining.ts"],
  {
    eager: true
  }
);
const Layout = () => import("@/layout/index.vue");

export const isAdmin = () => {
  const adminUserEnum = JSON.parse(
    localStorage.getItem("adminUserEnum") || "[]"
  );
  console.log("adminUserEnum", adminUserEnum);
  // const curDDUserInfo = JSON.parse(localStorage.getItem("ddUserInfo") || "{}");
  const curDDUserInfo = JSON.parse(localStorage.getItem("esgUserInfo") || "{}");
  console.log("curDDUserInfo", curDDUserInfo);
  console.log(
    "Checking admin: ",
    curDDUserInfo?.userid,
    "in",
    adminUserEnum.map(item => item.value)
  );
  return adminUserEnum.some(item => item.value === curDDUserInfo?.userid);
};

export const isEsgAdmin = () => {
  const esgEnum = JSON.parse(localStorage.getItem("esgEnum") || "[]");
  console.log("esgEnum", esgEnum);
  // const curDDUserInfo = JSON.parse(localStorage.getItem("ddUserInfo") || "{}");
  const curDDUserInfo = JSON.parse(localStorage.getItem("esgUserInfo") || "{}");
  console.log("curDDUserInfo", curDDUserInfo);
  console.log(
    "Checking esg admin: ",
    curDDUserInfo?.userid,
    "in",
    esgEnum.map(item => item.value)
  );
  return esgEnum.some(item => item.value.includes(curDDUserInfo?.userid));
};

export const isSiteHangzhou = () => {
  const esgUserInfo = JSON.parse(localStorage.getItem("esgUserInfo") || "{}");
  if (esgUserInfo?.site === "3") {
    return true;
  }
  return false;
};

/** 原始静态路由（未做任何处理） */
const routes = [
  {
    path: "/history",
    name: "HistoryLayout",
    redirect: "/history/index",
    component: Layout,
    meta: {
      icon: MENU_ICONS.history,
      title: t("menu.pointshistory"),
      rank: 1
    },
    children: [
      {
        path: "/history/index",
        name: "history",
        component: () => import("@/views/history/index.vue"),
        meta: {
          title: t("menu.pointshistory"),
          showParent: false,
          icon: MENU_ICONS.history
        }
      }
    ]
  },
  {
    path: "/score",
    name: "ScoreLayout",
    redirect: "/scoreRank/index",
    component: Layout,
    meta: {
      icon: MENU_ICONS.rank,
      title: t("menu.pointsrank"),
      rank: 2
    },
    children: [
      {
        path: "/scoreRank/index",
        name: "score",
        component: () => import("@/views/scoreRank/index.vue"),
        meta: {
          title: t("menu.pointsrank"),
          showParent: false,
          icon: MENU_ICONS.rank
        }
      }
    ]
  },
  {
    path: "/redeem",
    name: "RedeemLayout",
    redirect: "/redeem/index",
    component: Layout,
    meta: {
      icon: MENU_ICONS.redeem,
      title: t("menu.redeem"),
      rank: 3,
      // 菜单显隐由动态路由统一控制（见 router/utils.ts 的 canAccessRedeem），
      // 这里固定隐藏，避免与动态路由重复出菜单；直接访问 /redeem 由路由守卫兜底拦截。
      showLink: false
    },
    children: [
      {
        path: "/redeem/index",
        name: "redeem",
        component: () => import("@/views/redeem/index.vue"),
        meta: {
          title: t("menu.redeem"),
          showParent: false,
          icon: MENU_ICONS.redeem
        }
      }
    ]
  },
  {
    path: "/vote",
    name: "VoteLayout",
    redirect: "/vote/index",
    component: Layout,
    meta: {
      icon: MENU_ICONS.vote,
      title: t("menu.vote"),
      rank: 4,
      // 菜单显隐由动态路由统一控制（见 router/utils.ts 的 canAccessVote），
      // 这里固定隐藏，避免与动态路由重复出菜单；直接访问 /vote 由路由守卫兜底拦截。
      showLink: false
    },
    children: [
      {
        path: "/vote/index",
        name: "vote",
        component: () => import("@/views/vote/index.vue"),
        meta: {
          title: t("menu.vote"),
          showParent: false,
          icon: MENU_ICONS.vote
        }
      }
    ]
  }
  // {
  //   path: "/task",
  //   name: "TaskLayout",
  //   redirect: "/task/index",
  //   component: Layout,
  //   meta: {
  //     icon: MENU_ICONS.task,
  //     title: t("menu.task"),
  //     rank: 3,
  //     showLink: isSiteHangzhou()
  //   },
  //   children: [
  //     {
  //       path: "/task/index",
  //       name: "task",
  //       component: () => import("@/views/employeeTask/index.vue"),
  //       meta: {
  //         title: t("menu.task"),
  //         showParent: false,
  //         icon: MENU_ICONS.task
  //       }
  //     }
  //   ]
  // },
  // {
  //   path: "/monitor",
  //   name: "MonitorLayout",
  //   redirect: "/monitor/index",
  //   component: Layout,
  //   meta: {
  //     icon: MENU_ICONS.admin,
  //     title: t("menu.adminboard"),
  //     rank: 999, // 管理员设置 最后显示
  //     showLink: isAdmin()
  //   },
  //   children: [
  //     {
  //       path: "/monitor/index",
  //       name: "monitor",
  //       component: () => import("@/views/monitor/index.vue"),
  //       meta: {
  //         title: t("menu.adminboard"),
  //         showParent: false,
  //         icon: MENU_ICONS.admin
  //       }
  //     }
  //   ]
  // },
];

// 系统管理员路由
// if (isAdmin()) {
//   routes.push({
//     path: "/monitor",
//     name: "MonitorLayout",
//     redirect: "/monitor/index",
//     component: Layout,
//     meta: {
//       icon: MENU_ICONS.admin,
//       title: t("menu.adminboard"),
//       rank: 0
//     },
//     children: [
//       {
//         path: "/monitor/index",
//         name: "monitor",
//         component: () => import("@/views/monitor/index.vue"),
//         meta: {
//           title: t("menu.adminboard"),
//           showParent: false,
//           icon: MENU_ICONS.admin
//         }
//       }
//     ]
//   });
// }

Object.keys(modules).forEach(key => {
  routes.push(modules[key].default);
});

/** 导出处理后的静态路由（三级及以上的路由全部拍成二级） */
export const constantRoutes: Array<RouteRecordRaw> = formatTwoStageRoutes(
  formatFlatteningRoutes(buildHierarchyTree(ascending(routes.flat(Infinity))))
);

/** 用于渲染菜单，保持原始层级 */
export const constantMenus: Array<RouteComponent> = ascending(
  routes.flat(Infinity)
).concat(...remainingRouter);

/** 不参与菜单的路由 */
export const remainingPaths = Object.keys(remainingRouter).map(v => {
  return remainingRouter[v].path;
});

/** 创建路由实例 */
export const router: Router = createRouter({
  history: getHistoryMode(import.meta.env.VITE_ROUTER_HISTORY),
  routes: constantRoutes.concat(...(remainingRouter as any)),
  strict: true,
  scrollBehavior(to, from, savedPosition) {
    return new Promise(resolve => {
      if (savedPosition) {
        return savedPosition;
      } else {
        if (from.meta.saveSrollTop) {
          const top: number =
            document.documentElement.scrollTop || document.body.scrollTop;
          resolve({ left: 0, top });
        }
      }
    });
  }
});

/** 重置路由 */
export function resetRouter() {
  router.getRoutes().forEach(route => {
    const { name, meta } = route;
    if (name && router.hasRoute(name) && meta?.backstage) {
      router.removeRoute(name);
      router.options.routes = formatTwoStageRoutes(
        formatFlatteningRoutes(
          buildHierarchyTree(ascending(routes.flat(Infinity)))
        )
      );
    }
  });
  usePermissionStoreHook().clearAllCachePage();
}

/** 路由白名单 */
const whiteList = ["/login", "/login_"];

const { VITE_HIDE_HOME } = import.meta.env;

router.beforeEach((to: ToRouteType, _from, next) => {
  if (to.meta?.keepAlive) {
    handleAliveRoute(to, "add");
    // 页面整体刷新和点击标签页刷新
    if (_from.name === undefined || _from.name === "Redirect") {
      handleAliveRoute(to);
    }
  }
  // 先读会话级、再读持久化的登录信息，兼容「记住我」两种作用域
  const userInfo = getUserInfo<DataInfo<number>>();
  NProgress.start();
  const externalLink = isUrl(to?.name as string);
  if (!externalLink) {
    to.matched.some(item => {
      if (!item.meta.title) return "";
      const Title = getConfig().Title;
      if (Title) document.title = `${item.meta.title} | ${Title}`;
      else document.title = item.meta.title as string;
    });
  }
  /** 如果已经登录并存在登录信息后不能跳转到路由白名单，而是继续保持在当前页面 */
  function toCorrectRoute() {
    whiteList.includes(to.fullPath) ? next(_from.fullPath) : next();
  }
  if (Cookies.get(multipleTabsKey) && userInfo && hasLoginSession()) {
    // 「积分兑换」访问控制：目前全员开放，canAccessRedeem 返回 false 时非白名单用户即使手动输入地址也进不去
    if (to.path.startsWith("/redeem") && !canAccessRedeem()) {
      NProgress.done();
      next({ path: "/error/403" });
      return;
    }
    // 「投票」访问控制：目前仅白名单（沈皓钰）可访问，canAccessVote 返回 false 时即使手动输入地址也进不去
    if (to.path.startsWith("/vote") && !canAccessVote()) {
      NProgress.done();
      next({ path: "/error/403" });
      return;
    }
    // 无权限跳转403页面
    if (to.meta?.roles && !isOneOfArray(to.meta?.roles, userInfo?.roles)) {
      next({ path: "/error/403" });
    }
    // 开启隐藏首页后在浏览器地址栏手动输入首页welcome路由则跳转到404页面
    if (VITE_HIDE_HOME === "true" && to.fullPath === "/classify") {
      next({ path: "/error/404" });
    }
    if (_from?.name) {
      // name为超链接
      if (externalLink) {
        openLink(to?.name as string);
        NProgress.done();
      } else {
        toCorrectRoute();
      }
    } else {
      // 刷新
      if (
        usePermissionStoreHook().wholeMenus.length === 0 &&
        to.path !== "/login"
      ) {
        initRouter().then((router: Router) => {
          if (!useMultiTagsStoreHook().getMultiTagsCache) {
            const { path } = to;
            const route = findRouteByPath(
              path,
              router.options.routes[0].children
            );
            getTopMenu(true);
            // query、params模式路由传参数的标签页不在此处处理
            if (route && route.meta?.title) {
              if (isAllEmpty(route.parentId) && route.meta?.backstage) {
                // 此处为动态顶级路由（目录）
                const { path, name, meta } = route.children[0];
                useMultiTagsStoreHook().handleTags("push", {
                  path,
                  name,
                  meta
                });
              } else {
                const { path, name, meta } = route;
                useMultiTagsStoreHook().handleTags("push", {
                  path,
                  name,
                  meta
                });
              }
            }
          }
          // 确保动态路由完全加入路由列表并且不影响静态路由（注意：动态路由刷新时router.beforeEach可能会触发两次，第一次触发动态路由还未完全添加，第二次动态路由才完全添加到路由列表，如果需要在router.beforeEach做一些判断可以在to.name存在的条件下去判断，这样就只会触发一次）
          if (isAllEmpty(to.name)) router.push(to.fullPath);
        });
      }
      toCorrectRoute();
    }
  } else {
    // 白名单页面自行处理登录（登录门户回跳 / 钉钉免登）
    if (whiteList.includes(to.path)) {
      next();
      return;
    }
    // 记录用户访问的URL，用于登录后重定向（排除白名单路由）
    localStorage.setItem(UNLOGIN_URL_KEY, to.fullPath);
    // 先清掉残留的半登录态（如只剩 sessionStorage token / Cookie），避免静默登录时携带旧 token
    removeToken();
    // 无登录态时：有「记住我」凭据则静默登录，免去跳转登录门户
    loginWithRememberedCreds().then(ok => {
      if (ok) {
        // 登录成功后重新进入守卫，由上方「刷新」分支初始化动态路由
        next();
        return;
      }
      removeToken();
      // 钉钉环境走本地 /login 自动免登；普通浏览器直接跳统一登录门户
      if (navigator.userAgent.includes("DingTalk")) {
        next({ path: "/login" });
        return;
      }
      next(false);
      redirectToWebLogin();
    });
  }
});

router.afterEach(() => {
  NProgress.done();
});

export default router;
