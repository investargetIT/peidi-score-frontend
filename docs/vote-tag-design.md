# 员工文化标签「投票」设计需求

> 页面：`/#/pvote/index`（2026-12-30 起投票拆为独立项目，隐藏入口，不在积分系统菜单展示；原 `/#/vote/index` 已下线；投票管理并入投票页内「投票 / 投票管理」视图切换）
> 基线：PC 端先实现（移动端沿用响应式样式后续补充）
> 状态：2026-12-29 初稿；2026-12-29 后端正式接口见《API-ui-vote-tag.md》（`/ui/vote/**`），前端已按该文档对接，本文第 6、7 节为设计初稿，实际接口与库表以接口文档及 `20261229_ui_vote_tag_record.sql` 为准

## 1. 背景与目标

公司文化标签为「阳光、保鲜、担当、靠谱」。本模块用于员工之间互相贴文化标签：

- 全员参与：每个登录员工都可以给公司在册员工贴标签（也可以给自己贴）；
- 轻量互动：每个被贴人最多选 2 个标签，可贴可取消；
- 数据保密：员工端只能贴标签，看不到任何人的标签结果、数量与统计；
- HR 汇总：全部数据仅在 HR 后台查看 / 导出。

> 说明：需求原文中「保险」与项目既有文化用词不一致（`CompanyOverview.vue`、`EmployeeTask/constant.ts` 中均为「阳光、保鲜、担当、靠谱」），本文按 **保鲜** 设计；如确为「保险」，只需调整标签字典文案与枚举名称。

## 2. 本期范围

### 2.1 在范围内

- 投票页 `/vote/index`（PC 端桌面布局）；
- 候选人范围：佩蒂智创（杭州）基地在册员工；
- 标签贴 / 取消（每人最多 2 项）、自己贴自己；
- 员工端仅回显「我自己贴过的标签」，不展示任何汇总结果；
- 员工端接口：保存、查询我的记录（共 2 个）；
- HR 后台：查看全部明细、导出（接口与页面可在 HR 后台侧实现）。

### 2.2 不在范围内

- 员工端查看他人标签、得票数、排行、统计、导出；
- 员工端下载 / 导出入口；
- 给非智创基地员工贴标签；
- 公司内部评优、积分发放等其他业务（后续可基于本表扩展）。

## 3. 角色与权限

| 角色                     | 入口                          | 可操作                                               | 可查看数据                                           |
| ------------------------ | ----------------------------- | ---------------------------------------------------- | ---------------------------------------------------- |
| 普通员工（所有登录账号） | 菜单「投票」/ `/#/vote/index` | 给智创在册员工贴 / 取消标签（含自己，每人最多 2 项） | 仅能看到自己贴过的标签状态，看不到任何他人标签与数量 |
| HR / 管理员              | HR 后台（独立权限校验）       | 查看全部明细、按条件筛选、导出 Excel                 | 全部有效贴标签数据                                   |
| 未登录                   | —                             | —                                                    | 接口返回 401                                         |

权限要点：

- **现阶段投票页路由与菜单仅白名单可见 / 可访问**（`canAccessVote()` 校验 `VOTE_USER_IDS`，目前仅沈皓钰）；后续开放全员时将 `canAccessVote` 改为 `true` 或扩展白名单即可；
- 员工端接口从登录态解析 `voterId`，不信任前端传入的贴标签人 ID；
- 员工端**不提供**「查看全部 / 统计 / 导出」接口，避免通过接口越权获取结果数据；
- HR 接口必须单独做 HR 角色 / 白名单校验。

## 4. 业务规则

### 4.1 标签定义

| tag_code（英文枚举） | 中文名 | 前端颜色类型 | 说明                                                   |
| -------------------- | ------ | ------------ | ------------------------------------------------------ |
| `sunny`              | 阳光   | warning      | 积极正向                                               |
| `fresh`              | 保鲜   | success      | 保持学习与探索（需求原文写作「保险」，按「保鲜」实现） |
| `responsible`        | 担当   | primary      | 有责任心                                               |
| `reliable`           | 靠谱   | danger       | 值得信赖                                               |

- 标签固定 4 个，不允许员工自定义；
- 数据库存英文枚举 `tag_code`，展示名由前端 i18n / 后台字典表映射；
- 同一人对同一被贴人不可重复贴同一个标签。

### 4.2 候选员工（被贴人）范围

- 数据源：用户中心员工列表 `GET /ui/user/page`（全量在册员工）；
- 过滤条件：
  1. `site === "佩蒂智创（杭州）宠物科技有限公司"`（仅智创基地）；
  2. 应用统一排除名单 `filterExcludedEmployees`（排除重复 / 占位 / 外包账号，如「沈皓钰2」等，口径同积分管理）；
  3. 其余基地员工不展示、不可被贴。
- 分组展示：
  - 按部门组织架构树 `/attendance/dept/tree` 的部门路径分组（`上级 / 部门`）；
  - 未匹配到部门的员工归入「未分配部门」；
  - 部门下拉支持按部门筛选；搜索支持姓名 / 拼音 / 首字母。
- 被贴人范围与排除名单的最终校验以服务端为准（见 6.1 保存接口校验规则）。

### 4.3 贴标签规则

1. 每个登录员工可以给任意候选员工贴标签，**允许 `voterId === targetUserId`（给自己贴）**；
2. 同一被贴人最多选择 **2 个**不同标签；
3. 4 个标签可选 2 个；再次点击已选标签即取消该标签；
4. 已选满 2 个时，其余标签置灰；继续点击提示「每人最多贴 2 个标签」；
5. 不再限制「最多给多少人贴」「每人总票数」「同一人最多 3 票」等旧规则；
6. 保存以「贴标签人 + 被贴人」为粒度整体覆盖：提交的 `tags` 数组为当前最新选择，空数组表示清空；
7. 标签变更立即保存到服务端（或保存失败时回滚前端状态并提示）。

### 4.4 数据可见性

- **员工端**：
  - 仅返回当前登录用户自己提交的 `(targetUserId, tags)`；
  - 页面只展示「我贴过的标签」的选中态 / 取消入口；
  - 不展示任何人收到的标签列表、标签数量、排行、统计；
  - 不提供导出 / 下载。
- **HR 后台**：
  - 可查看全部有效记录（贴标签人、被贴人、标签、时间、部门等）；
  - 可按员工 / 部门 / 标签 / 时间筛选；
  - 可导出 Excel；导出文件包含明细（可扩展汇总 sheet）。

### 4.5 边界情况

| 场景                                | 处理                                                     |
| ----------------------------------- | -------------------------------------------------------- |
| 给自己贴标签                        | 允许（候选列表中本人卡片带「我」标记）                   |
| 提交超过 2 个标签                   | 服务端拒绝，返回 40002                                   |
| 提交不存在的标签                    | 服务端拒绝，返回 40001                                   |
| 被贴人不在智创在册范围 / 在排除名单 | 服务端拒绝，返回 40003                                   |
| 取消全部标签                        | 允许，`tags: []` 保存后删除对应记录                      |
| 重复提交相同 tags                   | 幂等成功，不产生重复行                                   |
| 员工离职 / 调出智创                 | 不再出现在候选人列表，不可再被贴；历史记录保留供 HR 查阅 |
| 同一账号多端并发修改                | 以最后一次保存为准（按人覆盖），不出现超过 2 个标签      |
| 未登录 / 登录失效                   | 接口返回 401，前端跳登录                                 |

## 5. 业务流程

```text
员工进入 /#/vote/index
  ├─ 拉取智创在册员工（/ui/user/page + 排除名单 + 基地过滤）
  ├─ 拉取部门组织架构（/attendance/dept/tree）
  ├─ 拉取「我的贴标签记录」 GET /vote/tag/mine
  │     └─ 渲染成员卡片：4 个标签按钮，回显我已选的标签（最多 2 个高亮）
  └─ 点击某个标签
        ├─ 本地预判：已选则取消，未满 2 项则加入，已满 2 项提示拦截
        ├─ 调用 POST /vote/tag/save { targetUserId, tags }
        ├─ 成功：更新本地选中态 + 提示「已为 张三 贴上「阳光」」/「已取消...」
        └─ 失败：回滚本次点击状态，提示错误信息
```

## 6. 接口设计

### 6.1 员工端接口（共 2 个）

#### ① 查询我的贴标签记录

```http
GET /vote/tag/mine
Authorization: <token>
```

- 说明：返回当前登录用户（token 解析）对每个被贴人已贴的标签，供页面回显；不支持查他人。
- 可选参数：`targetUserId`（仅查某个被贴人的我的标签），不传返回全部我的记录。
- 响应示例：

```json
{
  "code": 200,
  "msg": "success",
  "data": [
    {
      "targetUserId": "1926449443739600965",
      "targetName": "张三",
      "tags": ["sunny", "fresh"],
      "updatedAt": "2026-12-29 12:00:00"
    }
  ]
}
```

#### ② 保存我对某人的标签

```http
POST /vote/tag/save
Authorization: <token>
Content-Type: application/json

{
  "targetUserId": "1926449443739600965",
  "tags": ["sunny", "fresh"]
}
```

- 请求字段：
  - `targetUserId`：被贴人用户中心 ID（字符串，对应 `/ui/user/page` 的 `userId` / 登录缓存 `dataSource.id`）；
  - `tags`：标签枚举数组，去重后最多 2 项；传 `[]` 表示清空对 TA 的标签；
  - `voterId` 由服务端从 token 解析，**不接收前端传入**。
- 语义：整体覆盖「当前用户对该被贴人」的标签集合（幂等）；数据库按 (voter, target) 维度删旧插新。
- 服务端校验：
  1. 登录有效、用户为在册员工；
  2. `tags` 全部属于 `{sunny, fresh, responsible, reliable}`，去重后长度 ≤ 2；
  3. `targetUserId` 为智创基地在册员工且不在排除名单；
  4. 并发/重复保存后，该 (voter, target) 最终最多 2 条有效记录；
  5. 允许 `voterId === targetUserId`。
- 成功响应：

```json
{
  "code": 200,
  "msg": "success",
  "data": {
    "targetUserId": "1926449443739600965",
    "tags": ["sunny", "fresh"],
    "updatedAt": "2026-12-29 12:00:00"
  }
}
```

- 错误码建议：

| 业务码 | HTTP | 说明                                             |
| ------ | ---- | ------------------------------------------------ |
| 40001  | 400  | 标签非法（不存在 / 重复后仍不合法）              |
| 40002  | 400  | 同一被贴人最多选择 2 个标签                      |
| 40003  | 400  | 被贴人不在投票范围（非智创 / 不在册 / 排除名单） |
| 40100  | 401  | 未登录或 token 失效                              |
| 40101  | 403  | 无权限（保留：后续若收敛投票入口）               |

### 6.2 HR 后台接口（仅 HR 权限，员工端不可调用）

#### ③ 查看全部贴标签明细（HR 后台）

```http
GET /vote/admin/tag/page?pageNo=1&pageSize=20&voterKeyword=&targetKeyword=&deptId=&tagCode=&startDate=&endDate=
```

- 返回字段：贴标签人 id / 姓名 / 部门、被贴人 id / 姓名 / 部门、标签 code / 名称、创建时间、更新时间等；
- 权限：HR 角色 / HR 白名单校验，非 HR 返回 403；
- 用途：HR 后台列表页查看、筛选，不做员工端展示。

#### ④ 导出全部贴标签数据（HR 后台）

```http
GET /vote/admin/tag/export?...同上筛选参数...
```

- 返回 Excel 文件（`Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`），文件名建议 `员工文化标签投票明细_yyyyMMdd.xlsx`；
- 建议 Sheet1 明细：贴标签人、贴标签人部门、被贴人、被贴人部门、标签、贴标签时间；
- 可选 Sheet2 汇总：被贴人 + 各标签获得次数 + 总次数；
- 权限同 ③，导出动作记操作日志（操作人、时间、筛选条件）。

> 员工端不得暴露任何 admin / 统计 / 导出接口；HR 若已有独立后台，可按本约定由后台服务实现 ③④。

## 7. 数据库表设计

数据库：MySQL 8.0 / InnoDB / `utf8mb4_general_ci`。员工 ID 采用用户中心 ID（如 `1926449443739600965`，超过 JS 安全整数，接口层统一用字符串，数据库用 `BIGINT UNSIGNED` 或 `VARCHAR(32)` 均可，下文按 `BIGINT UNSIGNED`）。

### 7.1 标签字典表 `vote_tag_dict`

保存固定标签的 code / 展示名 / 排序，便于后台导出与后续扩展。

```sql
CREATE TABLE `vote_tag_dict` (
  `tag_code`   VARCHAR(32) NOT NULL COMMENT '标签编码：sunny/fresh/responsible/reliable',
  `tag_name`   VARCHAR(32) NOT NULL COMMENT '标签中文名：阳光/保鲜/担当/靠谱',
  `tag_type`   VARCHAR(16) NOT NULL DEFAULT '' COMMENT '前端展示类型：primary/success/warning/danger',
  `sort_no`    INT         NOT NULL DEFAULT 0  COMMENT '展示排序',
  `enabled`    TINYINT(1)  NOT NULL DEFAULT 1  COMMENT '1 启用 0 停用',
  `created_at` DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`tag_code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='文化标签字典表';

INSERT INTO `vote_tag_dict` (`tag_code`, `tag_name`, `tag_type`, `sort_no`) VALUES
('sunny',       '阳光', 'warning', 1),
('fresh',       '保鲜', 'success', 2),
('responsible', '担当', 'primary', 3),
('reliable',    '靠谱', 'danger',  4);
```

### 7.2 贴标签记录表 `vote_tag_record`

一行代表「某贴标签人给某被贴人贴了某个标签」；同一个 (voter, target) 最多 2 行（由业务事务校验，唯一索引兜底防重复）。

```sql
CREATE TABLE `vote_tag_record` (
  `id`               BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '主键',
  `voter_id`         BIGINT UNSIGNED NOT NULL COMMENT '贴标签人 id（登录用户 dataSource.id / 用户中心 userId）',
  `voter_name`       VARCHAR(64)     NOT NULL DEFAULT '' COMMENT '贴标签人姓名快照（HR 导出用，保存时写入）',
  `voter_dept_id`    VARCHAR(64)     NOT NULL DEFAULT '' COMMENT '贴标签人部门 id 快照',
  `voter_dept_name`  VARCHAR(255)    NOT NULL DEFAULT '' COMMENT '贴标签人部门路径快照',
  `target_user_id`   BIGINT UNSIGNED NOT NULL COMMENT '被贴标签人 id',
  `target_name`      VARCHAR(64)     NOT NULL DEFAULT '' COMMENT '被贴标签人姓名快照',
  `target_dept_id`   VARCHAR(64)     NOT NULL DEFAULT '' COMMENT '被贴标签人部门 id 快照',
  `target_dept_name` VARCHAR(255)    NOT NULL DEFAULT '' COMMENT '被贴标签人部门路径快照',
  `tag_code`         VARCHAR(32)     NOT NULL COMMENT '标签编码：sunny/fresh/responsible/reliable',
  `created_at`       DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updated_at`       DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_voter_target_tag` (`voter_id`, `target_user_id`, `tag_code`),
  KEY `idx_voter` (`voter_id`),
  KEY `idx_target` (`target_user_id`),
  KEY `idx_tag` (`tag_code`),
  KEY `idx_created` (`created_at`),
  CONSTRAINT `fk_vote_tag_dict` FOREIGN KEY (`tag_code`) REFERENCES `vote_tag_dict` (`tag_code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='员工文化标签贴标签记录表（当前有效结果）';
```

设计说明：

- **唯一索引 `uk_voter_target_tag`**：防止同一人对同一人重复贴同一个标签；
- **每人最多 2 项**：关系表无法用简单 CHECK 约束跨行数量，由保存接口事务内校验（见 7.3）；
- **姓名 / 部门快照字段**：员工姓名、部门后续可能变更或离职，保留保存时快照方便 HR 导出；如果后端能实时关联用户中心 / 组织架构，也可不落快照，查询时关联；
- **取消标签**：直接删除对应 `(voter, target, tag)` 行；`tags=[]` 即删除该 (voter, target) 全部行；
- **列表索引**：`idx_voter` 服务「我的记录」查询，`idx_target` / `idx_tag` / `idx_created` 服务 HR 筛选与汇总。

### 7.3 并发与事务

保存接口处理逻辑（伪代码）：

```sql
START TRANSACTION;
-- 1) 校验被贴人范围（在册、智创、不在排除名单）
-- 2) 锁定当前 voter + target 的现有记录，避免并发同时写入超过 2 项
SELECT `tag_code` FROM `vote_tag_record`
 WHERE `voter_id` = ? AND `target_user_id` = ?
 FOR UPDATE;
-- 3) 整体覆盖：删除旧记录，写入新 tags（去重、<= 2）
DELETE FROM `vote_tag_record`
 WHERE `voter_id` = ? AND `target_user_id` = ?;
INSERT INTO `vote_tag_record`
  (`voter_id`, `voter_name`, ..., `target_user_id`, `target_name`, ..., `tag_code`)
VALUES (...);
COMMIT;
```

- 如果数据库连接 / 框架不便于 `SELECT ... FOR UPDATE` 锁不存在的行，可改用：
  - 分布式锁 / Redis 锁 key：`vote:tag:{voterId}:{targetUserId}`，或
  - 先插入一张 `vote_tag_lock` 汇总表锁定该 (voter, target)，再校验与写入；
  - 最终以「查询该 (voter, target) 有效行数 ≤ 2」为准，超过则不提交。
- 更新时同步写 `updated_at`；`INSERT` 前先做 `tags` 去重与合法性校验。

### 7.4 可选：操作审计表 `vote_tag_log`

如果需要追溯「谁在什么时候加了 / 取消了哪个标签」，可加：

```sql
CREATE TABLE `vote_tag_log` (
  `id`             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `voter_id`       BIGINT UNSIGNED NOT NULL COMMENT '贴标签人 id',
  `target_user_id` BIGINT UNSIGNED NOT NULL COMMENT '被贴标签人 id',
  `tag_code`       VARCHAR(32)     NOT NULL COMMENT '标签编码',
  `action`         VARCHAR(16)     NOT NULL COMMENT 'ADD / REMOVE',
  `operator_id`    BIGINT UNSIGNED NOT NULL COMMENT '操作人 id（HR 变更时与 voter_id 区分）',
  `created_at`     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_voter_time` (`voter_id`, `created_at`),
  KEY `idx_target` (`target_user_id`),
  KEY `idx_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='贴标签操作审计日志（可选）';
```

本期可不做；如 HR 需要「原始提交 / 撤回记录」再启用。

### 7.5 常用查询

查询我的记录（对应接口 ①）：

```sql
SELECT `target_user_id`, `target_name`, `tag_code`, `updated_at`
  FROM `vote_tag_record`
 WHERE `voter_id` = ?
 ORDER BY `target_user_id`, `updated_at`;
```

HR 明细导出（对应接口 ④）：

```sql
SELECT r.`voter_id`,
       r.`voter_name`,
       r.`voter_dept_name`,
       r.`target_user_id`,
       r.`target_name`,
       r.`target_dept_name`,
       r.`tag_code`,
       d.`tag_name`,
       r.`created_at`,
       r.`updated_at`
  FROM `vote_tag_record` r
  LEFT JOIN `vote_tag_dict` d ON d.`tag_code` = r.`tag_code`
 WHERE (? IS NULL OR r.`tag_code` = ?)
 ORDER BY r.`target_user_id`, r.`voter_id`, r.`created_at`;
```

HR 汇总（可选 Sheet2：每个被贴人各标签获得次数）：

```sql
SELECT `target_user_id`,
       `target_name`,
       SUM(`tag_code` = 'sunny')       AS `sunny_cnt`,
       SUM(`tag_code` = 'fresh')       AS `fresh_cnt`,
       SUM(`tag_code` = 'responsible') AS `responsible_cnt`,
       SUM(`tag_code` = 'reliable')    AS `reliable_cnt`,
       COUNT(*)                        AS `total_cnt`
  FROM `vote_tag_record`
 GROUP BY `target_user_id`, `target_name`;
```

## 8. 前端对接说明

当前前端实现（`src/views/vote/index.vue`）：

- 已有标签枚举 `VOTE_TAGS = [sunny, fresh, responsible, reliable]`；
- 已有规则 `MAX_TAGS_PER_PERSON = 2`；
- 已有员工范围过滤：`site === 佩蒂智创（杭州）宠物科技有限公司` + `filterExcludedEmployees`；
- 当前持久化暂使用浏览器 `localStorage`（key：`peidi-vote-records-v3`），**仅用于后端接口就绪前的本地演示**；
- 接入后端时：
  1. 用接口 ① 替换 `loadVoteStore` / 初始化 `voteStore`，页面加载时拉取「我的记录」；
  2. 用接口 ② 替换 `toggleTagVote` 中的 localStorage 写入，做乐观更新 + 失败回滚，按钮加 loading / 防连点；
  3. 删除 localStorage 读写，员工端不再保留任何数据副本；
  4. HR 后台只调用 ③④ 接口，不放在 `/vote/index` 页面内。

## 9. 验收标准

- [ ] 所有登录员工都可进入投票页，看到自己的卡片带「我」，并可给自己及任意智创在册员工贴标签；
- [ ] 候选人只包含佩蒂智创（杭州）在册员工，排除名单账号不展示；
- [ ] 每位被贴人卡片展示 4 个标签按钮：阳光、保鲜、担当、靠谱；点击选中、再点取消，最多选 2 个，第 3 个禁用并提示；
- [ ] 刷新页面后，自己之前贴的标签正确回显；
- [ ] 页面及接口不展示他人标签、标签数量、排行、统计，也不存在员工端导出入口；
- [ ] 接口直接提交超过 2 个标签、非法标签、非智创被贴人会被服务端拒绝；
- [ ] HR 后台可查看全部明细并导出 Excel，非 HR 用户访问 HR 接口返回 403；
- [ ] 同一 (voter, target) 并发保存后数据库有效记录不超过 2 行且无重复标签。

## 10. 待确认事项

1. 标签「保鲜」与需求原文「保险」以哪个为准（当前按项目内文化用词「保鲜」）；
2. HR 后台是复用在现有系统内（需新增菜单/页面），还是已有独立 HR 后台只对接接口 ③④；
3. Excel 导出格式要求（仅明细 sheet，还是明细 + 汇总；列顺序与部门口径）；
4. 是否需要在新增/取消标签时保留审计日志（`vote_tag_log`）；
5. 排除名单是否沿用于投票候选人，以及离职员工历史记录的保留期限。
