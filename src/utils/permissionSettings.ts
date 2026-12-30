// 权限设置相关的工具函数
import { storageLocal } from "@pureadmin/utils";

/**
 * 「积分兑换」白名单（userId = 登录后 `dataSource.id`，不是钉钉 userId）。
 * 注意：兑换页已对全员开放（见下方 canAccessRedeem），
 * 该名单现在只控制「兑换页能否切换基地」（见 canSwitchRedeemSite）。
 * 增删可访问人员只改这个数组：加一行 `"id", // 姓名` 即可。
 */
export const REDEEM_USER_IDS = [
  "1926449443739600965", // 沈皓钰
  "1926449443739601629", // 杨世豪
  "1926449443739598909", // 周霖红
  "1869688287188811777", // 廖丽萍
  "1926449443739598850" // 黄琳艳
];

/**
 * 「投票」白名单（userId = 登录后 `dataSource.id`，不是钉钉 userId）。
 * 目前仅白名单内人员可见 / 可访问；后续开放给其他人时，往数组里追加 `"id", // 姓名` 即可。
 */
export const VOTE_USER_IDS = [
  "1926449443739600965", // 沈皓钰
  "1901573877226057730", // 董思萍
  "1869688287188811777", // 廖丽萍
  "1846392647319093250", // 夏琰
  "1926449443739601629", // 杨世豪
  "1926449443739601215", // 陈聂晗
  "1897131039436353538", // 林纤纤
  "1871811193805012994", // 沈烨丽
  "1926449443739601746", // 王湘妮
  "1926449443739601538", // 王晓莹
  "1926449443739598853", // 叶挺
  "1926449443739598850" // 黄琳艳
];

/**
 * 「投票管理」白名单（前端兜底，userId = 登录后 `dataSource.id`，不是钉钉 userId）。
 * 管理员仪表盘「投票管理」Tab 默认由后端候选人接口返回的 `hrAdmin` 标识控制，
 * 这里列入的账号同样可以看到入口；但后端 /vote/admin/** 接口仍会按其 voteHrAdmin 白名单校验，
 * 增删人员时需同步通知后端加上 / 去掉同一个 userId。
 */
export const VOTE_ADMIN_USER_IDS = [
  "1869688287188811777", // 廖丽萍
  "1846392647319093250", // 夏琰
  "1926449443739601629", // 杨世豪
  "1926449443739601215", // 陈聂晗
  "1897131039436353538", // 林纤纤
  "1871811193805012994", // 沈烨丽
  "1926449443739601746", // 王湘妮
  "1926449443739601538", // 王晓莹
  "1926449443739598853", // 叶挺
  "1926449443739598850" // 黄琳艳
];

/**
 * 权限配置对象
 * 每个模块对应一个权限ID数组
 */
export const permissionSettings = {
  // 积分兑换
  redeem: REDEEM_USER_IDS,
  // 投票
  vote: VOTE_USER_IDS,
  // 投票管理（HR 后台）
  voteAdmin: VOTE_ADMIN_USER_IDS
};

/**
 * 检查用户是否拥有指定模块的权限
 * @param userId 用户ID
 * @param module 模块名称
 * @returns 是否拥有权限
 */
export function hasPermission(userId: string, module: string): boolean {
  const modulePermissions =
    permissionSettings[module as keyof typeof permissionSettings];
  if (!modulePermissions) {
    return false;
  }
  return modulePermissions.includes(userId);
}

/** 当前登录用户 id（登录缓存 `dataSource.id`） */
export const getCurrentUserId = (): string => {
  try {
    const user = storageLocal().getItem("dataSource") as any;
    return user?.id != null ? String(user.id) : "";
  } catch {
    return "";
  }
};

/** 当前登录用户是否拥有某个模块的权限（同步，供路由/菜单使用） */
export const hasModulePermission = (module: string): boolean =>
  hasPermission(getCurrentUserId(), module);

/**
 * 侧边栏「积分兑换」是否可见 / 可访问。
 * 目前对全员开放（所有登录用户都能看到菜单并进入兑换页，页面内仍按本人所属基地收敛商品）。
 * 如需重新收敛到白名单，改成 `hasModulePermission("redeem")` 即可（路由、菜单、守卫会自动跟随）。
 */
export const canAccessRedeem = (): boolean => true;

/**
 * 兑换页是否允许切换基地：
 * 仅白名单内人员可切换（不做开发环境放开，保证本地与线上权限一致），
 * 其余员工虽然也能进兑换页，但只能查看/兑换自己所属基地的商品。
 */
export const canSwitchRedeemSite = (): boolean => hasModulePermission("redeem");

/**
 * 侧边栏「投票」是否可见 / 可访问。
 * 目前仅白名单内人员可见；路由、菜单、守卫会自动跟随。
 * 后续向全员开放时，改成 `true`（或按需扩展到白名单）即可。
 */
export const canAccessVote = (): boolean => hasModulePermission("vote");

/**
 * 管理员仪表盘「投票管理」是否可见（前端白名单兜底）。
 * 与后端候选人接口返回的 `hrAdmin` 任一为真即展示 Tab；
 * 实际数据接口仍需后端 voteHrAdmin 白名单放行。
 */
export const canAccessVoteAdmin = (): boolean =>
  hasModulePermission("voteAdmin");
