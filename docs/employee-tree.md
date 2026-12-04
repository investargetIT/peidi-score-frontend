# 管理积分 · 人员组织树构建说明

> 页面：`/#/monitor/index` →「管理积分」
> 代码：`src/views/monitor/index.vue`（取数）、`src/views/monitor/EmployeeList.vue`（建树 + 渲染）
> 数据快照：2026-12-03 实测（token 对应用户为夏琰，佩蒂智创（杭州）/ 数字化信息部）

---

## 1. 树的层级

```
基地（company）
└── 部门（dept）           ← 只有「佩蒂智创（杭州）」挂部门树
    ├── 子部门
    └── 员工（employee）
```

- **第一层：基地**，取员工记录的 `site` 字段（如「佩蒂智创（杭州）宠物科技有限公司」）。
- **第二层：部门**，来自部门组织架构接口；只有 `site === "佩蒂智创（杭州）宠物科技有限公司"` 的基地会挂部门树，其他 13 个基地直接「基地 → 员工」平铺。
- **第三层：员工**，挂在 `deptId` 对应的部门下。
- `deptId` 为空或在部门树中找不到的员工 → 统一挂到「未分配部门」。
- 没有任何员工的部门（含后代部门）会在建树时被裁掉。
- 默认只展开杭州基地的第一层部门；其他基地折叠。

---

## 2. 数据来源

### 2.1 员工列表

```
GET https://api.peidigroup.cn/ui/user/page
Header: Authorization: <token>
Query: pageNo=1&pageSize=10000&searchStr=[{"searchName":"data_source","searchType":"equals","searchValue":"1&#&2&#&...&#&17"}]
```

`searchValue` 来自 `GET /ui/common/enum?type=${localStorage.dataSource.id}Manage`，前端把所有枚举 `value` 用 `&#&` 拼接成一个字符串，作为唯一查询条件（实测返回全部 882 人）。

建树真正用到的字段：

| 字段                                  | 用途                                 |
| ------------------------------------- | ------------------------------------ |
| `id`                                  | 员工节点 id                          |
| `userId`                              | 用户中心 ID（不是节点 id）           |
| `fullName`                            | 节点显示名                           |
| `site`                                | 第一层基地分组                       |
| `deptId`                              | 挂到哪个部门                         |
| `lifeTimePoints` / `redeemablePoints` | 员工行右侧 `(终身积分 / 可兑换积分)` |
| `avatarUrl`                           | 员工行头像（无则默认头像）           |

### 2.2 部门组织架构树

```
GET https://user.peidigroup.cn/attendance/dept/tree
```

节点结构：

```json
{
  "deptName": "前台",
  "deptId": "854425488",
  "parentId": "1",
  "children": []
}
```

实测 5 个顶层节点、共 77 个部门节点：

```text
亿秒数字科技钉钉实施
前台: 哈宠 / 乐佩 / CRM / 宠这里门店 / 销售管理部 / 内容电商 / 传统分销 /
      好适嘉项目组 / Vivaland项目组 / 货架电商 / 大市场部 / 海外业务拓展部
中台: 大市场部 / NPD / 运营中心 / 数字化信息部
后台: 战略规划&商务拓展 / 行政部 / 人力资源部 / 法务部 / 财务部
集团管理中心: 集团总裁办 / 公共关系部 / 集团战略部 / 投资部
```

---

## 3. 节点 id 约定

节点类型完全靠 id 前缀判断：

```js
isCompanyNode = id => String(id).startsWith("company_");
isDeptNode = id => String(id).startsWith("dept_");
isEmployeeNode = id => !isCompanyNode(id) && !isDeptNode(id);
```

| 节点       | id 规则                   | 示例                                               |
| ---------- | ------------------------- | -------------------------------------------------- |
| 基地       | `company_${site}`         | `company_佩蒂智创（杭州）宠物科技有限公司`         |
| 部门       | `dept_${site}_${deptId}`  | `dept_佩蒂智创（杭州）宠物科技有限公司_939900386`  |
| 未分配部门 | `dept_unassigned_${site}` | `dept_unassigned_佩蒂智创（杭州）宠物科技有限公司` |
| 员工       | 员工表主键 `emp.id`       | `1928350964643332101`                              |

> 部门 id 拼上 `site`，避免多基地存在相同 `deptId` 时节点 key 冲突。

员工节点上的附加字段：

```js
{
  label: emp.name,          // = fullName
  id: emp.id,
  userId: emp.userId,
  empdata: emp,             // 原始员工对象
  site: emp.site,
  deptId: emp.deptId,
  avatarUrl: emp.avatarUrl,
  lifeTimePoints: emp.lifeTimePoints,
  redeemablePoints: emp.redeemablePoints
}
```

---

## 4. 建树流程

### 4.1 按 site 分组

```js
const siteMap = {};
props.employees.forEach(emp => {
  const site = emp.site || "未设置基地";
  (siteMap[site] ||= []).push(toTreeNode(emp));
});
```

一个 site 对应一个基地节点，`site` 为空归入「未设置基地」。

### 4.2 逐个基地构造

```js
treeEmployees = Object.entries(siteMap)
  .map(([site, emps]) =>
    buildSiteNode(
      site,
      emps,
      // 只有杭州基地 +「按部门展示」开关开启时，才使用部门树
      showDeptTree.value && site === HANGZHOU_SITE ? deptTreeData.value : null
    )
  )
  .sort(compareBySitePriority);
```

`HANGZHOU_SITE = "佩蒂智创（杭州）宠物科技有限公司"`，固定排在第一位。

### 4.3 buildSiteNode 两种模式

**模式 A：没有部门树**（其他 13 个基地 / 开关关闭 / 部门树接口失败）

```js
{
  label: site,
  id: "company_" + site,
  children: [...员工].sort(compareByLabelPinyin)
}
```

**模式 B：有部门树**（杭州默认走这里）

1. 收集部门树全部 `deptId`：

```js
function collectDeptIds(nodes, set = new Set()) {
  nodes.forEach(node => {
    if (node.deptId != null) set.add(String(node.deptId));
    collectDeptIds(node.children || [], set);
  });
  return set;
}
```

2. 员工按 `deptId` 分桶：

   - `deptId` 命中部门树 → `empByDept[deptId]`
   - `deptId` 为空 / 未命中 → `unassigned`

3. 递归裁剪部门树 `pruneDept`：

   - 先递归处理子部门；
   - **本部门有员工** 或 **任一后代部门有员工** → 保留，否则返回 `null` 删掉；
   - 保留节点的 `children = [...裁剪后的子部门, ...本部门直属员工（按姓名排序）]`；
   - 也就是说，**直属员工排在所有子部门后面**。

4. 顶层部门按部门树原顺序挂到基地下。

5. `unassigned` 不为空时，追加一个「未分配部门」节点。

```js
function buildSiteNode(siteLabel, empNodes, deptTree) {
  const children = [];

  if (deptTree?.length) {
    const deptIds = collectDeptIds(deptTree);
    const empByDept = new Map();
    const unassigned = [];

    empNodes.forEach(emp => {
      const d = emp.deptId != null ? String(emp.deptId) : "";
      if (d && deptIds.has(d)) {
        if (!empByDept.has(d)) empByDept.set(d, []);
        empByDept.get(d).push(emp);
      } else {
        unassigned.push(emp);
      }
    });

    const pruneDept = node => {
      const key = String(node.deptId);
      const hasHere = empByDept.has(key);
      const prunedChildren = (node.children || [])
        .map(pruneDept)
        .filter(Boolean);
      if (!hasHere && prunedChildren.length === 0) return null;

      const deptNode = {
        label: node.deptName || key,
        id: "dept_" + siteLabel + "_" + key,
        deptId: node.deptId,
        children: prunedChildren
      };
      if (hasHere) {
        deptNode.children = [
          ...prunedChildren,
          ...[...empByDept.get(key)].sort(compareByLabelPinyin)
        ];
      }
      return deptNode;
    };

    deptTree.forEach(top => {
      const pruned = pruneDept(top);
      if (pruned) children.push(pruned);
    });

    if (unassigned.length > 0) {
      children.push({
        label: "未分配部门",
        id: "dept_unassigned_" + siteLabel,
        children: [...unassigned].sort(compareByLabelPinyin)
      });
    }
  } else {
    children.push(...[...empNodes].sort(compareByLabelPinyin));
  }

  return { label: siteLabel, id: "company_" + siteLabel, children };
}
```

### 4.4 排序

| 对象       | 规则                                                         |
| ---------- | ------------------------------------------------------------ |
| 基地       | 杭州固定第一，其余按 label `localeCompare`（中文环境按拼音） |
| 部门       | 保持部门树接口返回顺序                                       |
| 同部门员工 | 按姓名 `localeCompare`                                       |
| 空 label   | 排最后                                                       |

### 4.5 默认展开

```js
const needExpand = treeEmployees
  .filter(siteNode => deptTreeForSite(siteNode.label)?.length)
  .map(siteNode => siteNode.id);

expandedOrgIds.value = Array.from(
  new Set([...expandedOrgIds.value, ...needExpand])
);
applyExpandedKeys(expandedOrgIds.value);
```

- 只有挂了部门树的杭州基地会被加入展开列表；
- 展开到第一层部门，部门/员工仍折叠；
- 其他 13 个基地全部折叠；
- `el-tree-v2` 数据重建是异步的，`applyExpandedKeys` 用 `getNode` 探测树是否就绪，未就绪则 50ms 后重试，避免 `treeNodeMap undefined`。

---

## 5. 搜索（只过滤树，不改结构规则）

```js
// 支持中英文逗号/分号分隔多人："张三,李四;王五"
const terms = searchValue
  .split(/[,，;；]/)
  .map(s => s.trim().toLowerCase())
  .filter(Boolean);

if (!terms.length) return treeEmployees;

// 逐个基地：在该基地子树里找命中的员工，命中则用命中员工重建基地节点
for (const siteNode of treeEmployees) {
  const matched = collectEmployeeNodes([siteNode]).filter(emp =>
    terms.some(term => matchName(emp.label, term))
  );
  if (matched.length) {
    result.push(
      buildSiteNode(siteNode.label, matched, deptTreeForSite(siteNode.label))
    );
  }
}
```

`matchName`：

```js
if (name.toLowerCase().includes(term)) return true; // 原串包含
const result = match(name, term); // pinyin-pro
return !!(result && result.length); // 全拼 / 首字母
```

- `张三`、`zhangsan`、`zs` 都能命中；
- 只匹配员工姓名，不匹配部门名、基地名；
- 命中员工仍保留其原来的「基地 → 部门」路径（会重新走一遍 `buildSiteNode`，空部门被裁掉）。

---

## 6. 佩蒂智创（杭州）实例（2026-12-03 实测）

### 6.1 建树结果

| 指标               |                                                              数值 |
| ------------------ | ----------------------------------------------------------------: |
| 全量员工           |                                                  882（14 个基地） |
| 杭州员工           |                                                               193 |
| 杭州有 `deptId`    |                                                               191 |
| 命中部门树         |                                                               191 |
| 未分配部门         | 2（丁春霞、外包设计）；「外包设计」在排除名单中，树上只显示丁春霞 |
| 有直属员工的部门   |                                                                48 |
| 裁剪后保留部门节点 |                                                                62 |
| 最大层级           |                        基地 → 部门 → 子部门 → 子子部门（共 5 层） |

杭州基地展开后的第一层：

| 顶层部门     | deptId    | 子树人数 |
| ------------ | --------- | -------: |
| 前台         | 854425488 |       93 |
| 中台         | 854445471 |       62 |
| 后台         | 854642426 |       23 |
| 集团管理中心 | 966513575 |       13 |

> 部门树里的顶层「亿秒数字科技钉钉实施」没有任何员工，被 `pruneDept` 裁掉。

### 6.2 结构示例

```text
company_佩蒂智创（杭州）宠物科技有限公司
├─ dept_..._854425488 前台（子树 93 人）
│  ├─ dept_..._854163810 哈宠（直属 1 人 + 子部门 11 人）
│  │  ├─ dept_..._857967870 设计
│  │  │  ├─ 张翕赏  (1926449443739601532)
│  │  │  └─ 李昂    (1926449443739598899)
│  │  ├─ dept_..._857983886 运营
│  │  ├─ dept_..._858181364 客服
│  │  ├─ dept_..._858213268 新媒体
│  │  └─ 王文妍   (1926449443739599976)   ← 直属员工排在子部门之后
│  ├─ dept_..._854410500 乐佩
│  ├─ dept_..._862991693 CRM
│  │  └─ dept_..._1000633201 客户服务（11 人）
│  ├─ ...
│  └─ dept_..._1119544681 大市场部（品牌公关PR / 数字营销DM / 产品市场PM）
├─ dept_..._854445471 中台
│  ├─ dept_..._928050432 运营中心
│  │  └─ dept_..._854497415 供应链管理
│  │     ├─ dept_..._939838463 采购（4 人）
│  │     └─ dept_..._940438038 仓储（31 人）
│  └─ dept_..._939900386 数字化信息部（4 人，含当前 token 用户 夏琰）
├─ dept_..._854642426 后台
└─ dept_..._966513575 集团管理中心
   └─ dept_..._939813409 集团战略部
      └─ dept_..._939761742 AAT孵化项目组（4 人）

dept_unassigned_佩蒂智创（杭州）宠物科技有限公司   未分配部门
└─ 丁春霞    （「外包设计」在排除名单中，不展示）
```

### 6.3 杭州完整部门表（裁剪后 62 个节点）

| 层级 | 部门路径                                  | deptId     | 本部门人数 | 子树人数 |
| ---- | ----------------------------------------- | ---------- | ---------: | -------: |
| 2    | 前台                                      | 854425488  |          0 |       93 |
| 3    | 前台 / 哈宠                               | 854163810  |          1 |       12 |
| 4    | 前台 / 哈宠 / 设计                        | 857967870  |          2 |        2 |
| 4    | 前台 / 哈宠 / 运营                        | 857983886  |          4 |        4 |
| 4    | 前台 / 哈宠 / 客服                        | 858181364  |          3 |        3 |
| 4    | 前台 / 哈宠 / 新媒体                      | 858213268  |          2 |        2 |
| 3    | 前台 / 乐佩                               | 854410500  |          1 |        3 |
| 4    | 前台 / 乐佩 / 客户组                      | 981813553  |          2 |        2 |
| 3    | 前台 / CRM                                | 862991693  |          0 |       13 |
| 4    | 前台 / CRM / 用户运营                     | 982079185  |          2 |        2 |
| 4    | 前台 / CRM / 客户服务                     | 1000633201 |         11 |       11 |
| 3    | 前台 / 销售管理部                         | 1062560603 |          0 |        4 |
| 4    | 前台 / 销售管理部 / 履约管理              | 934791329  |          2 |        2 |
| 4    | 前台 / 销售管理部 / 控价管理              | 981858573  |          1 |        1 |
| 4    | 前台 / 销售管理部 / 货盘分配              | 1063424565 |          1 |        1 |
| 3    | 前台 / 内容电商                           | 1062707457 |          0 |       21 |
| 4    | 前台 / 内容电商 / 抖音电商组              | 854033863  |         14 |       14 |
| 4    | 前台 / 内容电商 / 内容创作运营支持组      | 1062707956 |          5 |        5 |
| 4    | 前台 / 内容电商 / 私域运营组              | 1063586032 |          2 |        2 |
| 3    | 前台 / 传统分销                           | 1063040306 |          0 |        8 |
| 4    | 前台 / 传统分销 / 销售一组                | 854405501  |          4 |        4 |
| 4    | 前台 / 传统分销 / 销售二组                | 854421521  |          3 |        3 |
| 4    | 前台 / 传统分销 / 销售三组                | 1062713961 |          1 |        1 |
| 3    | 前台 / 好适嘉项目组                       | 1063100245 |          1 |        1 |
| 3    | 前台 / Vivaland项目组                     | 1063124204 |          1 |        1 |
| 3    | 前台 / 货架电商                           | 1063425039 |          0 |       14 |
| 4    | 前台 / 货架电商 / 天猫业务单元            | 854017879  |          0 |        7 |
| 5    | 前台 / 货架电商 / 天猫业务单元 / 零食     | 992836831  |          5 |        5 |
| 5    | 前台 / 货架电商 / 天猫业务单元 / 主粮     | 1119529652 |          2 |        2 |
| 4    | 前台 / 货架电商 / 京东业务单元            | 854710068  |          4 |        4 |
| 4    | 前台 / 货架电商 / 平台自营                | 1062607525 |          2 |        2 |
| 4    | 前台 / 货架电商 / 运营支持                | 1062696513 |          1 |        1 |
| 3    | 前台 / 大市场部                           | 1119544681 |          0 |       15 |
| 4    | 前台 / 大市场部 / 品牌公关PR              | 927790948  |          6 |        6 |
| 4    | 前台 / 大市场部 / 数字营销DM              | 982062180  |          6 |        6 |
| 4    | 前台 / 大市场部 / 产品市场PM              | 982315056  |          3 |        3 |
| 3    | 前台 / 海外业务拓展部                     | 1120078176 |          1 |        1 |
| 2    | 中台                                      | 854445471  |          0 |       62 |
| 3    | 中台 / 大市场部                           | 854239617  |          1 |       14 |
| 4    | 中台 / 大市场部 / 内容营销CM              | 981912553  |          0 |       13 |
| 5    | 中台 / 大市场部 / 内容营销CM / 创意设计组 | 858106826  |          4 |        4 |
| 5    | 中台 / 大市场部 / 内容营销CM / 营销视觉组 | 858185566  |          7 |        7 |
| 5    | 中台 / 大市场部 / 内容营销CM / 短视频运营 | 1063393753 |          2 |        2 |
| 3    | 中台 / NPD                                | 854426504  |          6 |        6 |
| 3    | 中台 / 运营中心                           | 928050432  |          3 |       38 |
| 4    | 中台 / 运营中心 / 供应链管理              | 854497415  |          0 |       35 |
| 5    | 中台 / 运营中心 / 供应链管理 / 采购       | 939838463  |          4 |        4 |
| 5    | 中台 / 运营中心 / 供应链管理 / 仓储       | 940438038  |         31 |       31 |
| 3    | 中台 / 数字化信息部                       | 939900386  |          4 |        4 |
| 2    | 后台                                      | 854642426  |          0 |       23 |
| 3    | 后台 / 战略规划&商务拓展                  | 854031916  |          2 |        2 |
| 3    | 后台 / 行政部                             | 854242637  |          6 |        6 |
| 3    | 后台 / 人力资源部                         | 854591384  |          6 |        6 |
| 3    | 后台 / 法务部                             | 939966286  |          2 |        2 |
| 3    | 后台 / 财务部                             | 981619927  |          0 |        7 |
| 4    | 后台 / 财务部 / 财务管理                  | 854277625  |          7 |        7 |
| 2    | 集团管理中心                              | 966513575  |          0 |       13 |
| 3    | 集团管理中心 / 集团总裁办                 | 863326388  |          3 |        3 |
| 3    | 集团管理中心 / 公共关系部                 | 939626827  |          3 |        3 |
| 3    | 集团管理中心 / 集团战略部                 | 939813409  |          2 |        6 |
| 4    | 集团管理中心 / 集团战略部 / AAT孵化项目组 | 939761742  |          4 |        4 |
| 3    | 集团管理中心 / 投资部                     | 940070170  |          1 |        1 |

> 层级 2 = 顶层部门（基地为 1）。「本部门人数」= 直接挂在该部门的员工数；「子树人数」= 本部门 + 所有后代部门员工数。

---

## 7. 边界情况

| 场景                                  | 行为                                                                                          |
| ------------------------------------- | --------------------------------------------------------------------------------------------- |
| 部门树接口失败或返回空                | `deptTreeData = []`，所有基地回退「基地 → 员工」平铺                                          |
| 员工没有 `site`                       | 归入「未设置基地」                                                                            |
| 员工 `deptId` 为空                    | 杭州 →「未分配部门」；其他基地本来就平铺                                                      |
| 员工 `deptId` 不在部门树中            | 杭州 →「未分配部门」                                                                          |
| 部门下没有任何员工（含后代）          | 被裁剪，不展示                                                                                |
| 部门有直属员工也有子部门              | 先展示子部门，再展示直属员工                                                                  |
| 多基地存在相同 `deptId`               | 节点 id 带 `site` 前缀，不会冲突                                                              |
| 搜索命中 0 人                         | 树为空，显示「暂无数据」                                                                      |
| 在排除名单中（userId 优先、姓名兜底） | 不建节点、不参与搜索，积分记录/团建经费台账导出均排除（名单见 `src/utils/employeeFilter.ts`） |

---

## 8. 核心代码位置

| 位置                                     | 作用                                          |
| ---------------------------------------- | --------------------------------------------- |
| `src/views/monitor/index.vue:290`        | `fetchUserListData()`：取员工列表             |
| `src/views/monitor/index.vue:382`        | `fetchSearchValue()`：拼 `data_source` 枚举   |
| `src/views/monitor/EmployeeList.vue:370` | `isCompanyNode / isDeptNode / isEmployeeNode` |
| `src/views/monitor/EmployeeList.vue:397` | `HANGZHOU_SITE`                               |
| `src/views/monitor/EmployeeList.vue:431` | `deptTreeForSite()`：只有杭州挂部门树         |
| `src/views/monitor/EmployeeList.vue:435` | `collectDeptIds()`                            |
| `src/views/monitor/EmployeeList.vue:446` | `collectEmployeeNodes()`                      |
| `src/views/monitor/EmployeeList.vue:458` | `buildSiteNode()`：核心建树函数               |
| `src/views/monitor/EmployeeList.vue:546` | watch 员工/部门树/开关 → 重建树               |
| `src/views/monitor/EmployeeList.vue:592` | `loadDeptTree()`：取部门树                    |
| `src/views/monitor/EmployeeList.vue:607` | `treeFilteredEmployees`：搜索过滤             |
| `src/utils/employeeFilter.ts`            | 排除名单（人员树 / 搜索 / 两类导出共用）      |
| `src/api/pmApi.ts:54`                    | `getDeptTree()`                               |
| `src/api/pmApi.ts:215`                   | `getUserList()`                               |
