/**
 * 部门树工具：把员工档案的 deptId 解析成部门展示文本。
 * 团建经费台账、积分记录导出共用，保证两处部门口径一致。
 */

/** 部门树里顶层的管理口径节点，导出时省略，保留真实业务层级 */
export const TOP_GROUPS = new Set(["前台", "中台", "后台", "集团管理中心"]);

/** 构建 deptId → 层级名称数组 */
export const buildDeptPathMap = (tree: any[]): Map<string, string[]> => {
  const map = new Map<string, string[]>();
  const walk = (nodes: any[], parents: string[]) => {
    (nodes || []).forEach(node => {
      if (!node) return;
      const name = node.deptName || String(node.deptId ?? "");
      const chain = [...parents, name];
      if (node.deptId !== undefined && node.deptId !== null) {
        map.set(String(node.deptId), chain);
      }
      walk(node.children || [], chain);
    });
  };
  walk(Array.isArray(tree) ? tree : [], []);
  return map;
};

/**
 * deptId → 部门展示文本。与手工台账一致：多层级用换行分隔（如 "大市场部\n营销视觉组"）。
 * 查不到时回退 "部门{id}"，并标记 known=false。
 */
export const resolveDeptPath = (
  pathMap: Map<string, string[]>,
  deptId: string
): { path: string; known: boolean } => {
  const chain = deptId ? pathMap.get(deptId) : undefined;
  if (!chain || chain.length === 0) {
    return { path: deptId ? `部门${deptId}` : "部门信息缺失", known: false };
  }
  const path =
    chain[0] && TOP_GROUPS.has(chain[0])
      ? chain.slice(1).length
        ? chain.slice(1)
        : chain // 员工直接挂在顶层口径节点上时，保留该节点名称，避免部门列空白
      : chain.slice();
  return { path: path.join("\n"), known: true };
};
