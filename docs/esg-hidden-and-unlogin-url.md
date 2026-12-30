# ESG 隐藏模块与登录回跳地址（pridi-unLoginUrl）排查记录

> 记录日期：2026-12-30
> 状态：仅记录排查结论与待讨论方案，**暂未改动代码**

## 1. 项目现状：主业务是积分系统，内嵌隐藏的 ESG 子项目

### 1.1 侧边栏可见的积分系统

- `/` 仪表盘（积分概览 + 个人团建经费）
- `/history` 积分历史
- `/score` 积分排行榜
- `/redeem` 积分兑换（全员开放）
- `/vote` 投票（白名单控制，文化标签投票）
- `/monitor` 管理员仪表盘（`adminUser` 枚举白名单，`router/utils.ts` 的 `initRouter()` 动态注入）
- `/task` 员工任务（杭州基地显示）

### 1.2 隐藏的 ESG 子项目（无菜单入口）

- **旧版 ESG**：`src/views/Esg/`
  - `index.vue`、`fillIn.vue`、`yearCard.vue`、`navbar.vue`
  - 填报组件：`CompanyOverview`、`EnvironmentalImpact`、`Employees`、`CorporateGovernance`、`ProductsServices`、`SupplierManagement`、`BusinessOperations`、`CommunityWelfare`、`OccupationalHealth`、`EsgManagement`、`EsgActionButtons`
  - 导出：`utils/exportExcel/`
  - 接口：`src/api/esg.ts`（`/esg/info`、`/esg/upload`）
- **新版 ESG（EsgPlus）**：`src/views/EsgPlus/`
  - `home`（ESG 数据管理平台首页）、`config`（表单字段配置）、`survey`（调研）、`view`（查看/导出）
  - 接口：`src/api/esgConfig.ts`（`/esg/config`、`/esg/config/update`）

### 1.3 ESG 的路由暴露情况

- `src/router/modules/remaining.ts`：`/pdesg` → `/pdesg/home`、`/pdesg/fillIn`、`/pdesg/config`、`/pdesg/survey`、`/pdesg/view`，`showLink: false`（不进侧边栏）。
  - **只隐藏、不拦截**：路由守卫没有 ESG 权限判断，任何已登录用户手动输入 URL 即可进入。
- `src/router/dynamic.ts`：还定义了一套 `/esg` + `esgAdminRoutes`，但 `addPermissionRoutes()` 从未被调用、`router.addRoute` 均被注释，属于死代码（同文件里的 `/monitor`、`/task` 旧定义同样未生效，实际生效的是 `router/utils.ts` 的 `initRouter()`）。
- 登录时仍会写入 ESG 相关缓存：`esgEnum`（`getEnumTypeList({ type: "esg" })`）与 `esgUserInfo`（`userid` / `site` / `dingId`），位置：`src/views/login/index.vue`、`src/utils/portalLogin.ts`。
  - `router/index.ts` 的 `isEsgAdmin()`、`dynamic.ts` 里的权限判断引用了它们（当前为死代码）。
  - `src/utils/site.ts` 的 `getCachedSiteId()` 会用 `esgUserInfo.site` 作为基地 id 兜底（被积分/兑换等逻辑共用，清理时需注意）。
  - `lay-navbar` 的 `isDingUser` 读取 `esgUserInfo.dingId`。

### 1.4 历史残留杂物

- `src/views/EsgPlus/D:Peidipeidi-score-frontendsrcviewsEsgPlusviewexport.ts`（疑似 Windows 路径误生成文件）
- `src/views/monitor/EmployeeList_.vue`（备份文件）
- `src/views/gante/`（甘特图，仅自引用，未挂路由）
- `src/views/permission/*`（demo 页，未挂路由）
- `docs/` 中没有 ESG 说明文档；`index.html` 标题为 `peidi-eps`

## 2. `pridi-unLoginUrl` 是登录后回跳地址

### 2.1 定义与通用读写

- 定义：`src/utils/portalLogin.ts`
  ```ts
  export const UNLOGIN_URL_KEY = "pridi-unLoginUrl";
  ```
- 写入：`src/router/index.ts` 路由守卫「未登录」分支，跳统一登录门户前写入用户原本要访问的 `to.fullPath`。
- 读取：`src/utils/portalLogin.ts` 的 `navigateAfterLogin()`：登录成功后若该键有值 → `router.push(unLoginUrl)`，否则回默认首页 `getTopMenu(true).path`。
- 注意：**读取后没有删除该键**（未 `removeItem`）。

### 2.2 ESG 页面的显式写入（退出时）

| 位置                                            | 写入值        | 退出后行为                                      |
| ----------------------------------------------- | ------------- | ----------------------------------------------- |
| `src/views/Esg/components/EsgActionButtons.vue` | `/pdesg`      | 只清 cookie（未清 token/记住我），跳 `/#/pdesg` |
| `src/views/Esg/navbar.vue`                      | `/pdesg`      | 清记住我凭据 + token + cookie，跳 `/#/pdesg`    |
| `src/views/EsgPlus/home/index.vue`              | `/pdesg/home` | 清记住我凭据 + token + cookie，跳 `/#/login_`   |

目的：ESG 没有菜单入口，退出（清登录态）后重新登录时靠这个键回到 ESG，而不是积分系统首页。

## 3. 已验证的问题场景：回跳地址残留导致又回到 ESG

步骤：

1. 从 ESG 退出并重新登录：`pridi-unLoginUrl = "/pdesg"`（或 `/pdesg/home`），登录回调页 `login_` 通过 `navigateAfterLogin()` 回到 ESG，**键值未清除**。
2. 用户手动输入积分系统路由（如 `/#/history/index`）：已登录状态，守卫走已登录分支，**不会改写该键**，仍为 `/pdesg`。
3. 在积分系统点「退出登录」：`useUserStoreHook().logOut()` 清 token + 记住我凭据后 `router.push("/login")`；`/login` 在白名单，守卫直接放行，**也不会改写该键**。
4. 重新登录：非钉钉环境走统一登录门户 → 回调 `#/login_` → `navigateAfterLogin()` 仍读到残留的 `/pdesg` → **被带回 ESG**，而此时期望进入积分系统。

补充说明：

- 「未登录时直接访问受保护路由被守卫拦截」会 `localStorage.setItem(UNLOGIN_URL_KEY, to.fullPath)` 覆盖旧值，这条路径正常。
- 钉钉内走本地 `/login` 免登（`src/views/login/index.vue`）登录成功后固定 `router.push(getTopMenu(true).path)`，**不读** `pridi-unLoginUrl`，不会回 ESG，但也会丢失原本要去的页面回跳。

## 4. 关联风险

- `EsgActionButtons.vue` 退出未清 token / 记住我凭据，存在被“记住我”立刻自动登回去的风险（`Esg/navbar.vue`、`EsgPlus/home` 已清）。
- `pridi-unLoginUrl` 未在读后清除，只要某次经 `login_` 登录，残留值会持续把用户带向旧地址（不限于 ESG）。
- `/pdesg/*` 仅隐藏菜单、未做权限校验，已登录用户可直接访问。
- ESG 与积分系统共用登录态、Layout、http 封装、i18n、`esgUserInfo`（含 `site.ts` 基地兜底、`lay-navbar` 钉钉判断），拆分或清理时需逐个确认。

## 5. 待讨论的修复方向（尚未实施）

1. `navigateAfterLogin()` 取值后立即 `localStorage.removeItem(UNLOGIN_URL_KEY)`，避免旧值反复生效；
2. 积分系统登出 / ESG 退出时根据场景决定是否清空或重设回跳地址；
3. 统一各 ESG 页面的退出逻辑（清 token、记住我凭据、cookie）；
4. 评估 `/pdesg/*` 是否补充访问权限控制；
5. 评估清理 `router/dynamic.ts` 死代码、`EsgPlus` 误生成文件等杂物。
