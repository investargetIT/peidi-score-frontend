/**
 * 当前登录用户所属基地
 *
 * 基地 id 的来源与口径（三者一致，可互相换算）：
 * - `localStorage.dataSource`：登录时 `user-check` 返回的用户信息，`dataSource` 字段即基地 id；
 * - `GET https://user.peidigroup.cn/user/site`：基地枚举 `[{ id, siteName }]`；
 * - 兑换商品接口的 `dataSource` 字段，就是这里的基地 id。
 */
import { storageLocal } from "@pureadmin/utils";
import { getUserSite } from "@/api/user";
import { getUserInfoData } from "@/api/pmApi";

export interface UserSite {
  /** 基地 id（与商品 dataSource、基地枚举 id 同源） */
  id: string;
  /** 基地名称；枚举拿不到时为空字符串 */
  siteName: string;
}

/** 佩蒂智创（杭州）基地 id：团建经费、部门树等专属功能都按它判断 */
export const HANGZHOU_SITE_ID = "3";

/**
 * 解析接口返回的 `dataSource`（基地 id）。
 * 《GET /ui/point/redeem/list》约定：多个基地用英文逗号分隔（如 `"3,5"`）。
 */
export const parseSiteIds = (dataSource?: number | string | null): string[] =>
  String(dataSource ?? "")
    .split(",")
    .map(id => id.trim())
    .filter(Boolean);

/** 判断 `dataSource` 是否包含指定基地 id（兼容单基地与 `"3,5"` 多基地） */
export const hasSiteId = (
  dataSource: number | string | null | undefined,
  siteId?: number | string | null
): boolean => {
  const target = siteId == null ? "" : String(siteId).trim();
  if (!target) return false;
  return parseSiteIds(dataSource).includes(target);
};

/**
 * 同步读取当前登录用户的基地 id（不发请求），供模板里的显隐判断使用。
 * 口径：登录缓存 `dataSource.dataSource` → 登录时写入的 `esgUserInfo.site`。
 */
export const getCachedSiteId = (): string => {
  const cached = storageLocal().getItem("dataSource") as any;
  const siteId = cached?.dataSource;
  if (siteId != null && siteId !== "") return String(siteId);
  try {
    const esgUserInfo = JSON.parse(localStorage.getItem("esgUserInfo") || "{}");
    return esgUserInfo?.site != null ? String(esgUserInfo.site) : "";
  } catch {
    return "";
  }
};

/** 当前登录用户是否佩蒂智创（杭州）基地（同步判断，仅用于界面显隐） */
export const isHangzhouSiteUser = () => getCachedSiteId() === HANGZHOU_SITE_ID;

/**
 * 当前登录用户是否「基地 3 管理员」：
 * 所属基地为 3，且在登录时拉取的 adminUser 枚举名单内（口径同 router/index.ts 的 isAdmin）。
 * 只有这类账号允许在兑换相关页面切换基地。
 */
export const isHangzhouSiteAdmin = (): boolean => {
  if (!isHangzhouSiteUser()) return false;
  try {
    const adminUserEnum = JSON.parse(
      localStorage.getItem("adminUserEnum") || "[]"
    );
    const curUserInfo = JSON.parse(localStorage.getItem("esgUserInfo") || "{}");
    if (!Array.isArray(adminUserEnum) || !curUserInfo?.userid) return false;
    return adminUserEnum.some(
      (item: any) => item?.value === curUserInfo.userid
    );
  } catch {
    return false;
  }
};

/** 基地枚举：[{ id, siteName }] */
export const fetchSiteList = async (): Promise<
  Array<{ id: string; siteName: string }>
> => {
  try {
    const res: any = await getUserSite();
    if (res?.success && Array.isArray(res.data)) {
      return res.data.map((item: any) => ({
        id: String(item.id),
        siteName: String(item.siteName ?? "")
      }));
    }
  } catch {
    // 枚举仅用于展示名称，失败时由调用方降级
  }
  return [];
};

/**
 * 解析当前登录用户所属基地。
 * 1. 优先用登录缓存的 `dataSource.dataSource`；
 * 2. 缺失时用用户档案 `ui/user/info` 的基地名称反查基地枚举
 *    （兼容旧缓存没有 dataSource 字段的账号）；
 * 3. 都拿不到返回 `null`，调用方应展示「未获取到所属基地」并拒绝展示跨基地数据。
 */
export const resolveUserSite = async (): Promise<UserSite | null> => {
  const cached = storageLocal().getItem("dataSource") as any;
  const cachedId = cached?.dataSource ? String(cached.dataSource) : "";
  const sites = await fetchSiteList();

  if (cachedId) {
    const hit = sites.find(item => item.id === cachedId);
    return { id: cachedId, siteName: hit?.siteName || "" };
  }

  const userId = cached?.id;
  if (!userId) return null;
  try {
    const userRes: any = await getUserInfoData({ userId });
    const siteLabel = userRes?.data?.site;
    if (!siteLabel) return null;
    const hit = sites.find(item => item.siteName === siteLabel);
    if (hit) return { id: hit.id, siteName: hit.siteName };
  } catch {
    // 档案查不到 → 交由调用方处理
  }
  return null;
};
