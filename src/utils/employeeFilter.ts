/**
 * 管理积分人员排除名单
 *
 * 名单内的员工仍存在于员工花名册中，但：
 * - 不在「管理积分」左侧人员树中展示、不参与姓名/拼音搜索；
 * - 不计入「积分记录」Excel 导出；
 * - 不计入「团建经费台账」Excel 导出。
 *
 * 排除口径：
 * 1. 有 userId 时只认 userId（用户中心 ID）—— 稳定、精确，不受改名影响，
 *    也不会因为重名误伤其他人（如存在两个「蒋子文」）；
 * 2. 没有 userId 时才按姓名兜底（未注册员工、部分数据源缺字段）；
 * 3. EXCLUDED_EMPLOYEE_NAMES_ALWAYS 中的姓名无论有无 userId 都强制排除
 *    （用于「沈皓钰2」这类重复/占位账号）。
 *
 * 需要排除更多人员时：优先往 EXCLUDED_EMPLOYEE_USER_IDS 追加 userId；
 * 拿不到 userId 的重复/占位账号加到 EXCLUDED_EMPLOYEE_NAMES_ALWAYS。
 */

/** 按 userId 排除（主口径） */
export const EXCLUDED_EMPLOYEE_USER_IDS = [
  "1926449443739600967", // 蒋子文
  "1926449443739601873", // 外包设计（外包设计师系统账号）
  "1926449443739601745" // 夏莱（佩蒂智创杭州）
];

/** 按姓名排除（兜底：无 userId、或 userId 与员工档案不同源的数据源，如积分记录） */
export const EXCLUDED_EMPLOYEE_NAMES = ["蒋子文", "外包设计", "夏莱"];

/**
 * 按姓名强制排除（即使有 userId 也排除）
 * 用于「沈皓钰2」这类重复/占位账号：拿不到稳定 userId，且必须从人员树与导出中移除。
 */
export const EXCLUDED_EMPLOYEE_NAMES_ALWAYS = ["沈皓钰2"];

type EmployeeLike = {
  userId?: string | number | null;
  name?: string | null;
  fullName?: string | null;
  userName?: string | null;
};

const normalizeId = (id?: string | number | null) =>
  id === undefined || id === null ? "" : String(id).trim();

/** 姓名是否命中排除名单（积分记录等「userId 与档案不同源」的数据源按姓名排除时使用） */
export const isExcludedEmployeeName = (name?: string | null) => {
  const text = String(name ?? "").trim();
  if (!text) return false;
  return (
    EXCLUDED_EMPLOYEE_NAMES.includes(text) ||
    EXCLUDED_EMPLOYEE_NAMES_ALWAYS.includes(text)
  );
};

/** 该员工是否被排除 */
export const isExcludedEmployee = (employee?: EmployeeLike | null) => {
  if (!employee) return false;
  const userId = normalizeId(employee.userId);
  const name = String(
    employee.name ?? employee.fullName ?? employee.userName ?? ""
  ).trim();
  // 姓名强制排除优先（有 userId 也要排除，如「沈皓钰2」）
  if (name && EXCLUDED_EMPLOYEE_NAMES_ALWAYS.includes(name)) return true;
  if (userId) return EXCLUDED_EMPLOYEE_USER_IDS.includes(userId);
  return isExcludedEmployeeName(name);
};

/** 过滤掉排除名单中的员工（兼容 userId / name / fullName / userName 字段） */
export const filterExcludedEmployees = <T extends EmployeeLike>(
  employees?: T[] | null
): T[] => (employees || []).filter(emp => !isExcludedEmployee(emp));
