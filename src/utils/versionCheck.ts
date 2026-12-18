import { ElMessageBox } from "element-plus";

/** 是否检测到新版本后直接刷新（false：弹窗提示由用户确认，避免打断正在填写的数据） */
const AUTO_RELOAD = false;

/** 本次会话已处理过的新版本入口文件，防止中间层缓存导致反复刷新/弹窗 */
const HANDLED_VERSION_KEY = "peidi-update-handled-entry";

const getEntryScript = (doc: Document): string => {
  const script = doc.querySelector<HTMLScriptElement>(
    'script[type="module"][src]'
  );
  return script?.getAttribute("src") || "";
};

/** 是否有正在进行的 loading（上传/保存等），有则跳过本次检查 */
const isBusy = (): boolean => {
  return Array.from(
    document.querySelectorAll<HTMLElement>(".el-loading-mask")
  ).some(el => el.offsetParent !== null);
};

/**
 * 生产环境版本更新检测
 *
 * 构建产物 JS/CSS 文件名带 hash，只要重新部署后入口文件变化，页面即可感知。
 * 这里通过强制无缓存的请求拉取最新 index.html，比较入口 script 的 hash 是否变化：
 * - 变化则提示（或直接）刷新页面，让用户拿到最新代码
 * - 仅在 PROD 环境启用，开发环境由 Vite HMR 处理
 */
export const setupVersionCheck = () => {
  if (!import.meta.env.PROD) return;

  const currentEntry = getEntryScript(document);
  if (!currentEntry) return;

  let checking = false;
  let prompting = false;

  const checkUpdate = async () => {
    if (checking || prompting) return;
    if (document.visibilityState === "hidden") return;
    if (isBusy()) return;
    checking = true;
    try {
      // 相对当前页面路径解析 index.html，并带时间戳绕过浏览器/代理缓存
      const url = new URL("index.html", window.location.href);
      url.searchParams.set("_t", Date.now().toString());
      const res = await fetch(url.toString(), { cache: "no-store" });
      if (!res.ok) return;

      const html = await res.text();
      const latestDoc = new DOMParser().parseFromString(html, "text/html");
      const latestEntry = getEntryScript(latestDoc);
      if (!latestEntry || latestEntry === currentEntry) return;

      // 同一版本只处理一次，防止刷新后仍命中旧缓存时死循环
      if (sessionStorage.getItem(HANDLED_VERSION_KEY) === latestEntry) return;
      sessionStorage.setItem(HANDLED_VERSION_KEY, latestEntry);

      if (AUTO_RELOAD) {
        window.location.reload();
        return;
      }

      prompting = true;
      try {
        await ElMessageBox.confirm(
          "检测到系统已发布新版本，刷新后即可使用最新功能。",
          "版本更新提示",
          {
            confirmButtonText: "立即刷新",
            cancelButtonText: "稍后",
            type: "info",
            closeOnClickModal: false
          }
        );
        window.location.reload();
      } catch {
        // 用户选择「稍后」，本次会话不再重复提示同一版本
      } finally {
        prompting = false;
      }
    } catch (error) {
      console.warn("[version-check] 检查版本失败:", error);
    } finally {
      checking = false;
    }
  };

  // 首屏加载完成后延迟检查，避免影响首屏性能
  window.setTimeout(checkUpdate, 10 * 1000);
  // 定时检查（5 分钟）
  window.setInterval(checkUpdate, 5 * 60 * 1000);
  // 页面从后台切回前台时立即检查
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") checkUpdate();
  });
};
