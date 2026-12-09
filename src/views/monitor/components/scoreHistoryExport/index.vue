<script setup lang="ts">
import { ref } from "vue";
import { getScoreHistoryList, getDeptTree } from "@/api/pmApi";
import {
  Upload,
  OfficeBuilding,
  Calendar,
  Timer
} from "@element-plus/icons-vue";
import { ElMessage } from "element-plus";
import { exportScoreHistoryToExcel } from "./export";
import {
  isExcludedEmployee,
  isExcludedEmployeeName
} from "@/utils/employeeFilter";
import { buildDeptPathMap, resolveDeptPath } from "@/utils/dept";
import dayjs from "dayjs";

// 员工花名册：导出以「基地在职员工」为基准，0 积分 0 记录的员工也要占一行
interface EmployeeRow {
  id?: string | number;
  userId?: string | number | null;
  fullName?: string;
  name?: string;
  site?: string;
  deptId?: string | number | null;
  email?: string;
  education?: string;
  hireDate?: string;
  lifeTimePoints?: number | null;
  redeemablePoints?: number | null;
}

interface ScoreRecordRow {
  userId?: string | number | null;
  userName?: string;
  siteName?: string;
  email?: string;
  education?: string;
  hireDate?: string;
  lifeTimePoints?: number | null;
  redeemablePoints?: number | null;
  createdAt?: string;
  recordTypeName?: string;
  redeemReviewUserName?: string;
  pointsChange?: number;
  remark?: string;
}

const props = defineProps<{
  employees?: EmployeeRow[];
}>();

// 与 EmployeeList 保持一致：基地为空时归入该兜底分组
const DEFAULT_SITE_LABEL = "未设置基地";

const siteName = ref("");
// 正在导出对话框
const messageInfo = ref(null);

// 导出时间选择弹窗
const dialogVisible = ref(false);
const yearMode = ref<"all" | "custom">("all");
const selectedYear = ref<string>(dayjs().format("YYYY"));

//#region 导出逻辑
// 点击导出：先弹窗选择「全部时间 / 指定年份」
const handleExport = (data: { label: string }) => {
  siteName.value = data.label;
  yearMode.value = "all";
  selectedYear.value = dayjs().format("YYYY");
  dialogVisible.value = true;
};

const confirmExport = () => {
  if (yearMode.value === "custom" && !selectedYear.value) {
    ElMessage.warning("请选择年份");
    return;
  }
  dialogVisible.value = false;
  const year = yearMode.value === "custom" ? selectedYear.value : "";
  messageInfo.value = ElMessage({
    message: "正在导出中...",
    type: "info",
    duration: 0
  });
  fetchHistoryList(siteName.value, year);
};
//#endregion

//#region 请求逻辑
// 后端单页上限 10000，翻页拉全量，避免记录被截断
const PAGE_SIZE = 10000;
const fetchAllRecords = async (searchStr: string) => {
  const all: ScoreRecordRow[] = [];
  let pageNo = 1;
  while (true) {
    const res: any = await getScoreHistoryList({
      pageNo,
      pageSize: PAGE_SIZE,
      searchStr
    });
    if (res.code !== 200) throw new Error(res.msg || "获取积分记录失败");
    const records: ScoreRecordRow[] = res.data?.records || [];
    all.push(...records);
    const total = res.data?.total || 0;
    if (all.length >= total || records.length === 0) break;
    pageNo += 1;
  }
  return all;
};

// 记录的 siteName 是否属于当前基地（后端 siteName 过滤不生效，改为客户端匹配）
const matchSite = (row: ScoreRecordRow, site: string) => {
  const s = String(row.siteName ?? "").trim();
  // 员工无基地时在树里归入「未设置基地」，对应记录 siteName 为空
  if (site === DEFAULT_SITE_LABEL) return !s;
  return s === site;
};

const fetchHistoryList = async (site: string, year: string) => {
  try {
    // 服务端只保留可靠的条件：oaDelete / show_flag（+ 年份 like）；
    // 基地改用客户端过滤，避免 siteName 过滤恒为 0 导致导出为空。
    const searchArr: any[] = [
      {
        searchName: "oaDelete",
        searchType: "equals",
        searchValue: "0"
      },
      {
        searchName: "show_flag",
        searchType: "equals",
        searchValue: 1
      }
    ];
    // 指定年份：createdAt like "YYYY"（后端仅支持 equals/like，like 可命中日期字符串里的年份）
    if (year) {
      searchArr.push({
        searchName: "createdAt",
        searchType: "like",
        searchValue: year
      });
    }
    const all = await fetchAllRecords(JSON.stringify(searchArr));
    const records = all.filter(row => matchSite(row, site));
    formatData(records, year);
  } catch (err: any) {
    ElMessage.error("获取积分记录失败:" + (err?.message || err));
    messageInfo.value?.close();
  }
};
//#endregion

// 部门树：deptId → 部门路径（与团建经费台账同口径），供导出新增的「部门」列使用
const fetchDeptPathMap = async () => {
  try {
    const res: any = await getDeptTree();
    const tree = Array.isArray(res?.data)
      ? res.data
      : Array.isArray(res)
        ? res
        : [];
    return buildDeptPathMap(tree);
  } catch (error) {
    console.warn("获取部门树失败，积分记录导出的部门列将留空:", error);
    return new Map<string, string[]>();
  }
};

// 导出前的数据处理
// 以「基地在职员工花名册」为基准合并积分记录：0 积分、0 记录的员工同样输出一行，
// 保证 Excel 人数与左侧员工树人数一致。
const formatData = async (data: ScoreRecordRow[], year = "") => {
  const siteEmployees = (props.employees || []).filter(
    emp => (emp?.site || DEFAULT_SITE_LABEL) === siteName.value
  );

  // 部门列文本：部门树拿不到时留空；deptId 为空/不在树里归入「未分配部门」（与左侧树一致）
  const deptPathMap = await fetchDeptPathMap();
  const deptText = (deptId?: string | number | null) => {
    if (deptPathMap.size === 0) return "";
    const id =
      deptId === undefined || deptId === null ? "" : String(deptId).trim();
    if (!id || !deptPathMap.has(id)) return "未分配部门";
    const { path } = resolveDeptPath(deptPathMap, id);
    return path.split("\n").join("/");
  };

  // 匹配口径（兼容性优先，保证「以前有记录的现在也有」）：
  // 1) 主键用「姓名」——与旧版导出一致，历史记录都能对上人；
  // 2) 姓名为空/对不上时，再用 userId 兜底（记录 userId 与员工档案 userId 可能不同源，
  //    不能作为唯一匹配依据，否则会出现全员「无积分记录」）；
  // 3) 同名多人时优先取 userId 命中的那几条，避免互相串数据；
  // 4) 姓名做去空白归一 + 忽略大小写，避免首尾/全角空格导致匹配失败。
  const normalizeName = (userName?: string | null) =>
    String(userName ?? "")
      .replace(/\s+/g, "")
      .trim()
      .toLowerCase();
  const nameKey = (userName?: string | null) =>
    `name:${normalizeName(userName)}`;
  const idKey = (userId: string | number) => String(userId).trim();

  // 全部记录按姓名 / 按 userId 建索引（userId 索引含全部记录，仅作兜底）
  const recordsByName = new Map<string, ScoreRecordRow[]>();
  const recordsById = new Map<string, ScoreRecordRow[]>();
  data.forEach(item => {
    const nKey = nameKey(item.userName);
    if (!recordsByName.has(nKey)) recordsByName.set(nKey, []);
    recordsByName.get(nKey)!.push(item);

    if (item.userId !== undefined && item.userId !== null) {
      const uKey = idKey(item.userId);
      if (!recordsById.has(uKey)) recordsById.set(uKey, []);
      recordsById.get(uKey)!.push(item);
    }
  });

  // 花名册人数（按姓名统计），用于判断该姓名下是否需要再用 userId 拆分
  const employeeCountByName = new Map<string, number>();
  siteEmployees.forEach(emp => {
    const key = nameKey(emp?.fullName || emp?.name);
    employeeCountByName.set(key, (employeeCountByName.get(key) || 0) + 1);
  });

  // 已被认领的记录（对象引用），避免同名场景重复计入或重复出现在「花名册外」提示里
  const consumed = new Set<ScoreRecordRow>();
  const sortDesc = (records: ScoreRecordRow[]) =>
    records
      .slice()
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  // 积分历史文本：空值不写 null/undefined，统一换成可读文案，便于人工核对
  const textOr = (value: unknown, fallback: string) => {
    if (value === null || value === undefined) return fallback;
    const text = String(value).trim();
    // 后端偶发把 null 序列化成字符串 "null"，一并按缺失处理
    if (!text || text === "null" || text === "undefined") return fallback;
    return text;
  };
  const toHistoryText = (records: ScoreRecordRow[]) =>
    sortDesc(records)
      .map(item => {
        const createdAt = textOr(item.createdAt, "时间缺失");
        const typeName = textOr(item.recordTypeName, "类型缺失");
        const reviewer = textOr(item.redeemReviewUserName, "--");
        // 积分变动为 0 是有效值，只有缺失才记为 0
        const points =
          item.pointsChange === null || item.pointsChange === undefined
            ? 0
            : item.pointsChange;
        const remark = textOr(item.remark, "无备注");
        return `${createdAt} || ${typeName} || ${reviewer} || ${points} || ${remark} `;
      })
      .join("\n") || "无积分记录";

  // 1. 花名册员工：无论有无记录都生成一行，保证导出行数/人数与员工树一致
  const rows = siteEmployees.map(emp => {
    const userName = emp?.fullName || emp?.name || "";
    const key = nameKey(userName);
    const empId =
      emp?.userId !== undefined && emp?.userId !== null
        ? idKey(emp.userId)
        : "";

    // 姓名命中且未被认领的记录（主口径，与旧版导出一致）
    let records = (recordsByName.get(key) || []).filter(
      item => !consumed.has(item)
    );
    // 姓名为空或没命中时，用 userId 兜底，避免记录「明明有却导出成无」
    if (records.length === 0 && empId) {
      records = (recordsById.get(empId) || []).filter(
        item => !consumed.has(item)
      );
    }
    // 同名多人且只有一份记录时，用 userId 收窄到本人
    if (
      records.length > 0 &&
      empId &&
      (employeeCountByName.get(key) || 0) > 1
    ) {
      const idMatched = records.filter(
        item =>
          item.userId !== undefined &&
          item.userId !== null &&
          idKey(item.userId) === empId
      );
      if (idMatched.length > 0) records = idMatched;
    }
    records.forEach(item => consumed.add(item));

    // 积分等以员工档案（员工树同源，实时值）为准，缺失时回退本人最新记录，仍缺失记 0
    const latest = sortDesc(records)[0];
    // 本次导出范围内（全部时间 / 指定年份）这些记录的积分净变化
    const pointsDelta = records.reduce(
      (sum, item) => sum + (Number(item.pointsChange) || 0),
      0
    );
    return {
      siteName: emp?.site || DEFAULT_SITE_LABEL,
      department: deptText(emp?.deptId),
      userName,
      email: emp?.email ?? latest?.email ?? "",
      education: emp?.education ?? latest?.education ?? "",
      hireDate: emp?.hireDate ?? latest?.hireDate ?? "",
      lifeTimePoints: emp?.lifeTimePoints ?? latest?.lifeTimePoints ?? 0,
      redeemablePoints: emp?.redeemablePoints ?? latest?.redeemablePoints ?? 0,
      pointsDelta,
      history: toHistoryText(records)
    };
  });

  // 2. 花名册外的历史记录（已离职/已删除账号等）
  // 默认不写入 Excel：导出口径是「员工列表的人数」，混入花名册外的人会导致行数对不上。
  // 但这类记录不能静默丢弃，导出后单独提示条数，需要时可把开关打开。
  const INCLUDE_UNROSTERED = false;
  const extras = [];
  const restByName = new Map<string, ScoreRecordRow[]>();
  data.forEach(item => {
    if (consumed.has(item)) return;
    // 排除名单人员（见 @/utils/employeeFilter）：既不计入导出，也不出现在「未计入」提示里。
    // 积分记录里的 userId 可能与员工档案不同源，这里同时按姓名兜底判断。
    if (isExcludedEmployee(item) || isExcludedEmployeeName(item.userName)) {
      return;
    }
    const key = nameKey(item.userName);
    if (!restByName.has(key)) restByName.set(key, []);
    restByName.get(key)!.push(item);
  });
  restByName.forEach(records => {
    const latest = sortDesc(records)[0];
    if (!latest) return;
    extras.push({
      siteName: latest.siteName || siteName.value,
      // 花名册外记录没有档案 deptId，部门留空
      department: "",
      userName: latest.userName || "",
      email: latest.email ?? "",
      education: latest.education ?? "",
      hireDate: latest.hireDate ?? "",
      lifeTimePoints: latest.lifeTimePoints ?? 0,
      redeemablePoints: latest.redeemablePoints ?? 0,
      pointsDelta: records.reduce(
        (sum, item) => sum + (Number(item.pointsChange) || 0),
        0
      ),
      history: toHistoryText(records)
    });
  });
  extras.sort((a, b) =>
    String(a.userName).localeCompare(String(b.userName), "zh-Hans-CN")
  );

  await exportScoreHistoryToExcel(
    INCLUDE_UNROSTERED ? [...rows, ...extras] : rows,
    `${siteName.value}_积分记录_${year ? `${year}_` : ""}${dayjs().format("YYYY-MM-DD")}.xlsx`,
    year
  );
  messageInfo.value?.close();

  if (!INCLUDE_UNROSTERED && extras.length > 0) {
    const names = extras.map(item => item.userName);
    const nameText =
      names.length <= 5
        ? names.join("、")
        : `${names.slice(0, 5).join("、")} 等`;
    ElMessage.warning(
      `另有 ${extras.length} 人（已不在员工列表，含离职）的历史记录未计入本次导出：${nameText}`
    );
  }
};

defineExpose({
  handleExport
});
</script>

<template>
  <div>
    <el-tooltip
      class="item"
      effect="dark"
      content="导出积分记录"
      placement="top"
      :show-after="300"
    >
      <el-button :icon="Upload" size="small" link />
    </el-tooltip>

    <!-- 导出时间选择 -->
    <el-dialog
      v-model="dialogVisible"
      title="导出积分记录"
      width="min(92vw, 440px)"
      append-to-body
      class="score-export-dialog"
    >
      <!-- 基地信息 -->
      <div class="export-base">
        <el-icon class="base-icon"><OfficeBuilding /></el-icon>
        <div class="base-info">
          <div class="base-label">基地</div>
          <div class="base-name">{{ siteName }}</div>
        </div>
      </div>

      <div class="section-label">时间范围</div>
      <div class="export-mode">
        <div
          class="mode-card"
          :class="{ 'is-active': yearMode === 'all' }"
          @click="yearMode = 'all'"
        >
          <el-icon class="mode-icon"><Calendar /></el-icon>
          <span>全部时间</span>
        </div>
        <div
          class="mode-card"
          :class="{ 'is-active': yearMode === 'custom' }"
          @click="yearMode = 'custom'"
        >
          <el-icon class="mode-icon"><Timer /></el-icon>
          <span>指定年份</span>
        </div>
      </div>

      <div v-if="yearMode === 'custom'" class="export-year">
        <el-date-picker
          v-model="selectedYear"
          type="year"
          value-format="YYYY"
          placeholder="请选择年份"
          style="width: 100%"
        />
      </div>

      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :icon="Upload" @click="confirmExport">
          导出
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
/* 基地信息卡片 */
.export-base {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 14px 16px;
  margin-bottom: 20px;
  background: linear-gradient(135deg, #eef4ff, #f7f9ff);
  border: 1px solid #e2ebff;
  border-radius: 12px;
}

.base-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  font-size: 20px;
  color: #2563eb;
  background: #fff;
  border-radius: 10px;
  box-shadow: 0 2px 6px rgb(37 99 235 / 12%);
}

.base-info {
  min-width: 0;
}

.base-label {
  font-size: 12px;
  color: #909399;
}

.base-name {
  margin-top: 2px;
  font-size: 15px;
  font-weight: 600;
  color: #1f2937;
  word-break: break-all;
}

.section-label {
  margin-bottom: 10px;
  font-size: 13px;
  font-weight: 600;
  color: #606266;
}

/* 时间范围：两个可点击卡片 */
.export-mode {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.mode-card {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: center;
  padding: 14px 0;
  font-size: 14px;
  font-weight: 500;
  color: #4b5563;
  cursor: pointer;
  background: #fafbfc;
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  transition: all 0.2s ease;
}

.mode-card:hover {
  color: #2563eb;
  border-color: #93c5fd;
}

.mode-card.is-active {
  color: #2563eb;
  background: #eff6ff;
  border-color: #2563eb;
  box-shadow: 0 2px 8px rgb(37 99 235 / 15%);
}

.mode-icon {
  font-size: 16px;
}

.export-year {
  margin-top: 16px;
}
</style>
