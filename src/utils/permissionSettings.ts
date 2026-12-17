// 权限设置相关的工具函数
import { storageLocal } from "@pureadmin/utils";

/**
 * 「积分兑换」白名单（userId = 登录后 `dataSource.id`，不是钉钉 userId）。
 * 增删可访问人员只改这个数组：加一行 `"id", // 姓名` 即可，路由与菜单会自动跟随。
 */
export const REDEEM_USER_IDS = [
  "1926449443739600965", // 沈皓钰
  "1926449443739601629", // 杨世豪
  "1926449443739598909", // 周霖红
  "1869688287188811777", // 廖丽萍
  "1926449443739598850" // 黄琳艳
];

/**
 * 权限配置对象
 * 每个模块对应一个权限ID数组
 */
export const permissionSettings = {
  // 积分兑换
  redeem: REDEEM_USER_IDS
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
 * 开发环境默认放开，方便本地联调；线上只认白名单。
 */
export const canAccessRedeem = (): boolean =>
  process.env.NODE_ENV === "development" || hasModulePermission("redeem");

/**
 * 兑换页是否允许切换基地：
 * 仅当前积分兑换白名单内人员可切换（不做开发环境放开，保证本地与线上权限一致），
 * 其余员工即使后续开放了兑换页，也只能查看/兑换自己所属基地的商品。
 */
export const canSwitchRedeemSite = (): boolean => hasModulePermission("redeem");
