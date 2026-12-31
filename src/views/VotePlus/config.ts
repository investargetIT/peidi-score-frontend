/**
 * 投票页展示配置（集中维护）
 *
 * 修改本文件即可调整投票页的展示规则，无需改动页面逻辑：
 * - 顶层分栏顺序
 * - 隐藏部门 / 隐藏部门中保留的员工 / 任意部门都不展示的员工
 * - 部门排序定制（在默认「按最早入职日期」排序基础上的相对顺序微调）
 */

/** 顶层分栏顺序（页面左 → 右） */
export const TOP_GROUP_ORDER = ["前台", "中台", "后台", "集团管理中心"];

/** 未能归入 TOP_GROUP_ORDER 的部门统一归入该分组 */
export const OTHER_TOP_GROUP = "其他";

/**
 * 隐藏部门关键词：部门完整路径中任一段包含关键词即命中（含其下属子部门）。
 * 例："仓储" 命中「中台 / 运营中心 / 供应链管理 / 仓储」；"乐佩" 命中「前台 / 乐佩 / 客户组」。
 * 命中的部门只保留 KEEP_NAMES_IN_HIDDEN_DEPT 里的员工，其余员工不展示。
 */
export const HIDDEN_DEPT_KEYWORDS = ["仓储", "乐佩"];

/**
 * 隐藏部门中仍需保留展示的员工姓名（部门分组保留，不会丢掉部门信息）。
 * 姓名匹配会先去除空白与零宽字符；接口姓名为异体/繁简体时按实际写法填写。
 */
export const KEEP_NAMES_IN_HIDDEN_DEPT = ["张杰杰", "袁瓅"];

/** 任意部门下都不展示的员工姓名（占位 / 外包 / 特定排除账号） */
export const HIDDEN_EMPLOYEE_NAMES = ["外包设计", "丁春霞", "夏莱"];

/**
 * 部门排序定制规则（可选，在默认排序之后应用）
 *
 * 默认排序：同顶层分栏内，按「部门内最早入职日期」升序（无入职日期的排后）。
 * 每条规则表示：`before` 部门需要排在 `after` 部门前面，只调整两者相对顺序，不影响其他部门。
 * 部门名填写分栏内展示的名称（去掉顶层前缀后的路径），例如：
 *   - "集团战略部"                      ← 对应「集团管理中心 / 集团战略部」
 *   - "集团战略部 / AAT孵化项目组"      ← 对应「集团管理中心 / 集团战略部 / AAT孵化项目组」
 */
export const DEPT_SORT_RULES: Array<{ before: string; after: string }> = [
  { before: "集团战略部", after: "集团战略部 / AAT孵化项目组" }
];

/**
 * 员工部门映射定制（覆盖接口返回的部门归属，用于钉钉组织树里不存在的虚拟部门）
 * - name：员工姓名（与接口 fullName 一致，匹配时会去空白/零宽字符）
 * - topGroup：归属的顶层分栏（必须是 TOP_GROUP_ORDER 之一）
 * - deptName：分栏内展示的部门名称（不带顶层前缀）
 * 相同 topGroup + deptName 的员工会归入同一个部门分组；离开原部门后原部门人数自动重算。
 */
export const EMPLOYEE_DEPT_OVERRIDES: Array<{
  name: string;
  topGroup: string;
  deptName: string;
}> = [{ name: "李玉伟", topGroup: "集团管理中心", deptName: "集团研发中心" }];

/**
 * 部门内成员排序定制（可选，在默认「入职日期升序」排序之后应用）
 * - deptName：部门在分栏内展示的名称（去掉顶层前缀后的路径，如「行政部」「人力资源部」）
 * - first：排在该部门最前面的员工姓名（按数组顺序）
 * - last：排在该部门最后面的员工姓名（按数组顺序）
 * 未列出的员工保持默认的入职日期排序。
 */
export const DEPT_PERSON_ORDER_RULES: Array<{
  deptName: string;
  first?: string[];
  last?: string[];
}> = [
  { deptName: "行政部", last: ["蒋凤娟"] },
  { deptName: "人力资源部", first: ["董思萍"] },
  { deptName: "大市场部 / 内容营销CM / 创意设计组", first: ["廖佳晨"] },
  { deptName: "CRM / 客户服务", first: ["陶莹"] },
  { deptName: "法务部", first: ["廖新玲"] },
  { deptName: "NPD", first: ["王微"] },
  { deptName: "大市场部 / 数字营销DM", first: ["余甜甜"] },
  { deptName: "大市场部 / 产品市场PM", first: ["万璐瑶"] },
  { deptName: "货架电商 / 天猫业务单元 / 主粮", first: ["刘天然"] },
  { deptName: "内容电商 / 抖音电商组", first: ["梁钰", "方林霞"] }
];
