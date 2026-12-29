<template>
  <div :class="{ 'is-mobile': isMobile }">
    <el-card class="vote-admin-card">
      <div class="vote-admin-header">
        <div class="vote-admin-title">{{ t("voteAdmin.title") }}</div>
        <el-button
          type="primary"
          :icon="Download"
          :loading="exporting"
          @click="handleExport"
        >
          {{ t("voteAdmin.export") }}
        </el-button>
      </div>

      <div class="history-sub-bar">
        <div class="bar-tip">{{ t("voteAdmin.titleTip") }}</div>
      </div>

      <div class="filter-bar">
        <el-form :model="searchForm" inline class="filter-form" @submit.prevent>
          <el-form-item :label="t('voteAdmin.voter')" prop="voterKeyword">
            <el-input
              v-model="searchForm.voterKeyword"
              clearable
              :placeholder="t('voteAdmin.voterPlaceholder')"
              @keyup.enter="handleSearch"
            />
          </el-form-item>
          <el-form-item :label="t('voteAdmin.voterDept')" prop="voterDeptId">
            <el-select
              v-model="searchForm.voterDeptId"
              clearable
              filterable
              :placeholder="t('voteAdmin.deptPlaceholder')"
            >
              <el-option
                v-for="opt in deptOptions"
                :key="opt.value"
                :label="opt.label"
                :value="opt.value"
              />
            </el-select>
          </el-form-item>
          <el-form-item :label="t('voteAdmin.target')" prop="targetKeyword">
            <el-input
              v-model="searchForm.targetKeyword"
              clearable
              :placeholder="t('voteAdmin.targetPlaceholder')"
              @keyup.enter="handleSearch"
            />
          </el-form-item>
          <el-form-item :label="t('voteAdmin.targetDept')" prop="targetDeptId">
            <el-select
              v-model="searchForm.targetDeptId"
              clearable
              filterable
              :placeholder="t('voteAdmin.deptPlaceholder')"
            >
              <el-option
                v-for="opt in deptOptions"
                :key="opt.value"
                :label="opt.label"
                :value="opt.value"
              />
            </el-select>
          </el-form-item>
          <el-form-item :label="t('voteAdmin.tag')" prop="tagCode">
            <el-select
              v-model="searchForm.tagCode"
              clearable
              :placeholder="t('voteAdmin.tagPlaceholder')"
            >
              <el-option
                v-for="tag in TAG_OPTIONS"
                :key="tag.code"
                :label="tagLabelByCode(tag.code)"
                :value="tag.code"
              />
            </el-select>
          </el-form-item>
          <el-form-item :label="t('voteAdmin.time')" prop="dateRange">
            <el-date-picker
              v-model="searchForm.dateRange"
              type="daterange"
              value-format="YYYY-MM-DD"
              range-separator="-"
              :start-placeholder="t('voteAdmin.startDate')"
              :end-placeholder="t('voteAdmin.endDate')"
              class="vote-date-range"
            />
          </el-form-item>
          <el-form-item class="filter-item-actions">
            <el-button type="primary" @click="handleSearch">
              {{ t("voteAdmin.query") }}
            </el-button>
            <el-button @click="handleReset">
              {{ t("voteAdmin.reset") }}
            </el-button>
          </el-form-item>
        </el-form>
      </div>

      <el-table
        v-loading="loading"
        :data="records"
        class="vote-admin-table"
        header-row-class-name="exchange-header"
        style="width: 100%"
      >
        <template #empty>
          <div class="vote-admin-empty">{{ t("voteAdmin.empty") }}</div>
        </template>
        <el-table-column :label="t('voteAdmin.voter')" min-width="170">
          <template #default="scope">
            <div class="vote-user-cell">
              <span class="vote-user-name">{{
                scope.row.voterName || "-"
              }}</span>
              <span v-if="scope.row.voterDeptName" class="vote-dept-text">{{
                scope.row.voterDeptName
              }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column :label="t('voteAdmin.target')" min-width="170">
          <template #default="scope">
            <div class="vote-user-cell">
              <span class="vote-user-name">{{
                scope.row.targetName || "-"
              }}</span>
              <span v-if="scope.row.targetDeptName" class="vote-dept-text">{{
                scope.row.targetDeptName
              }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column :label="t('voteAdmin.tag')" width="110" align="center">
          <template #default="scope">
            <el-tag :type="tagTypeOf(scope.row.tagCode)" effect="light" round>
              {{ tagLabelOf(scope.row) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column
          :label="t('voteAdmin.firstTime')"
          width="170"
          align="center"
        >
          <template #default="scope">
            {{ formatTime(scope.row.createdAt) }}
          </template>
        </el-table-column>
        <el-table-column
          :label="t('voteAdmin.updatedAt')"
          width="170"
          align="center"
        >
          <template #default="scope">
            {{ formatTime(scope.row.updatedAt) }}
          </template>
        </el-table-column>
      </el-table>

      <div class="vote-admin-pagination">
        <el-pagination
          :current-page="pagination.pageNo"
          :page-size="pagination.pageSize"
          :page-sizes="[20, 50, 100]"
          :total="pagination.total"
          background
          layout="total, sizes, prev, pager, next, jumper"
          @current-change="handlePageChange"
          @size-change="handleSizeChange"
        />
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, reactive, ref } from "vue";
import { useI18n } from "vue-i18n";
import { Download } from "@element-plus/icons-vue";
import { ElMessage } from "element-plus";
import dayjs from "dayjs";
import ExcelJS from "exceljs";
import { getDeptTree } from "@/api/pmApi";
import {
  getVoteAdminTagPage,
  type VoteAdminTagQuery,
  type VoteAdminTagRecord
} from "@/api/vote";

const { t } = useI18n();

const TAG_OPTIONS = [
  { code: "sunny", type: "warning" },
  { code: "fresh", type: "success" },
  { code: "responsible", type: "primary" },
  { code: "reliable", type: "danger" }
] as const;

type TagCode = (typeof TAG_OPTIONS)[number]["code"];
type TagType = "primary" | "success" | "warning" | "danger" | "info";

/** 导出时分页请求的每页条数（服务端 pageSize 硬上限 100） */
const EXPORT_PAGE_SIZE = 100;

const tagTypeOf = (code?: string): TagType =>
  TAG_OPTIONS.find(tag => tag.code === code)?.type || "info";

const tagLabelByCode = (code?: string) => {
  if (!code) return "-";
  const key = `vote.tags.${code}`;
  const text = t(key);
  return text === key ? code : text;
};

const tagLabelOf = (row: VoteAdminTagRecord) =>
  row.tagName || tagLabelByCode(row.tagCode);

const formatTime = (val?: string) => val || "-";

// 移动端检测：仅用于样式，不改变列表逻辑
const isMobile = ref(false);
let mobileMediaQuery: MediaQueryList | null = null;
const handleMobileChange = (e: MediaQueryListEvent | MediaQueryList) => {
  isMobile.value = e.matches;
};
onMounted(() => {
  mobileMediaQuery = window.matchMedia("(max-width: 768px)");
  isMobile.value = mobileMediaQuery.matches;
  mobileMediaQuery.addEventListener("change", handleMobileChange);
});
onBeforeUnmount(() => {
  mobileMediaQuery?.removeEventListener("change", handleMobileChange);
});

const searchForm = reactive({
  voterKeyword: "",
  voterDeptId: "",
  targetKeyword: "",
  targetDeptId: "",
  tagCode: "",
  dateRange: [] as string[]
});

const pagination = reactive({
  pageNo: 1,
  pageSize: 20,
  total: 0
});

const records = ref<VoteAdminTagRecord[]>([]);
const loading = ref(false);
const exporting = ref(false);
const deptOptions = ref<{ value: string; label: string }[]>([]);

const buildQuery = (): VoteAdminTagQuery => {
  const params: VoteAdminTagQuery = {};
  if (searchForm.voterKeyword.trim()) {
    params.voterKeyword = searchForm.voterKeyword.trim();
  }
  if (searchForm.voterDeptId) params.voterDeptId = searchForm.voterDeptId;
  if (searchForm.targetKeyword.trim()) {
    params.targetKeyword = searchForm.targetKeyword.trim();
  }
  if (searchForm.targetDeptId) params.targetDeptId = searchForm.targetDeptId;
  if (searchForm.tagCode) params.tagCode = searchForm.tagCode;
  if (
    Array.isArray(searchForm.dateRange) &&
    searchForm.dateRange.length === 2
  ) {
    params.startDate = searchForm.dateRange[0];
    params.endDate = searchForm.dateRange[1];
  }
  return params;
};

const fetchList = async () => {
  loading.value = true;
  try {
    const res: any = await getVoteAdminTagPage({
      ...buildQuery(),
      pageNo: pagination.pageNo,
      pageSize: pagination.pageSize
    });
    if (res?.code === 200) {
      records.value = Array.isArray(res.data?.records) ? res.data.records : [];
      pagination.total = Number(res.data?.total) || 0;
    } else {
      records.value = [];
      pagination.total = 0;
      ElMessage.error(res?.msg || t("voteAdmin.loadFailed"));
    }
  } catch (error: any) {
    records.value = [];
    pagination.total = 0;
    ElMessage.error(error?.message || t("voteAdmin.loadFailed"));
  } finally {
    loading.value = false;
  }
};

const handleSearch = () => {
  pagination.pageNo = 1;
  fetchList();
};

const handleReset = () => {
  searchForm.voterKeyword = "";
  searchForm.voterDeptId = "";
  searchForm.targetKeyword = "";
  searchForm.targetDeptId = "";
  searchForm.tagCode = "";
  searchForm.dateRange = [];
  pagination.pageNo = 1;
  fetchList();
};

const handlePageChange = (pageNo: number) => {
  pagination.pageNo = pageNo;
  fetchList();
};

const handleSizeChange = (pageSize: number) => {
  pagination.pageSize = pageSize;
  pagination.pageNo = 1;
  fetchList();
};

const fetchDeptOptions = async () => {
  try {
    const res: any = await getDeptTree();
    const tree = Array.isArray(res?.data)
      ? res.data
      : Array.isArray(res)
        ? res
        : [];
    const options: { value: string; label: string }[] = [];
    const walk = (nodes: any[], parents: string[]) => {
      (nodes || []).forEach(node => {
        if (!node) return;
        const name = node.deptName || String(node.deptId ?? "");
        const chain = [...parents, name];
        if (node.deptId !== undefined && node.deptId !== null) {
          options.push({
            value: String(node.deptId),
            label: chain.join(" / ")
          });
        }
        walk(node.children || [], chain);
      });
    };
    walk(tree, []);
    options.push({ value: "UNASSIGNED", label: t("vote.unassignedDept") });
    deptOptions.value = options;
  } catch {
    deptOptions.value = [
      { value: "UNASSIGNED", label: t("vote.unassignedDept") }
    ];
  }
};

/** 导出防 Excel 公式注入：以 = + - @ 等开头的文本前置单引号 */
const safeCell = (value?: unknown) => {
  const text = value === null || value === undefined ? "" : String(value);
  return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
};

/** 按当前筛选条件全量分页拉取所有明细（忽略页面当前页码/每页条数） */
const fetchAllRecordsForExport = async (): Promise<VoteAdminTagRecord[]> => {
  const all: VoteAdminTagRecord[] = [];
  let pageNo = 1;
  let total = 0;
  do {
    const res: any = await getVoteAdminTagPage({
      ...buildQuery(),
      pageNo,
      pageSize: EXPORT_PAGE_SIZE
    });
    if (res?.code !== 200) {
      throw new Error(res?.msg || t("voteAdmin.loadFailed"));
    }
    const list: VoteAdminTagRecord[] = Array.isArray(res.data?.records)
      ? res.data.records
      : [];
    total = Number(res.data?.total) || 0;
    all.push(...list);
    if (!list.length) break;
    pageNo += 1;
  } while ((pageNo - 1) * EXPORT_PAGE_SIZE < total);
  return all;
};

const styleExportSheet = (sheet: ExcelJS.Worksheet) => {
  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF2563EB" }
  };
  headerRow.alignment = { vertical: "middle", horizontal: "center" };
  headerRow.height = 24;

  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    row.alignment = { vertical: "middle", horizontal: "left" };
    row.font = { size: 11 };
    row.height = 20;
  });

  sheet.columns?.forEach(column => {
    let maxLength = 0;
    column.eachCell?.({ includeEmpty: true }, cell => {
      const length = cell.value ? String(cell.value).length : 0;
      if (length > maxLength) maxLength = length;
    });
    const current = column.width || 10;
    column.width = Math.min(Math.max(maxLength + 2, current), 50);
  });
};

const buildExportWorkbook = (list: VoteAdminTagRecord[]) => {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Peidi Score System";
  workbook.created = new Date();

  // Sheet1：投票明细（与页面列表口径一致）
  const detailSheet = workbook.addWorksheet(t("voteAdmin.sheetDetail"));
  detailSheet.columns = [
    { header: t("voteAdmin.voter"), key: "voterName", width: 16 },
    { header: t("voteAdmin.voterDept"), key: "voterDeptName", width: 30 },
    { header: t("voteAdmin.target"), key: "targetName", width: 16 },
    { header: t("voteAdmin.targetDept"), key: "targetDeptName", width: 30 },
    { header: t("voteAdmin.tag"), key: "tagName", width: 12 },
    { header: t("voteAdmin.firstTime"), key: "createdAt", width: 20 },
    { header: t("voteAdmin.updatedAt"), key: "updatedAt", width: 20 }
  ];
  list.forEach(item => {
    detailSheet.addRow({
      voterName: safeCell(item.voterName || "-"),
      voterDeptName: safeCell(item.voterDeptName || ""),
      targetName: safeCell(item.targetName || "-"),
      targetDeptName: safeCell(item.targetDeptName || ""),
      tagName: safeCell(tagLabelOf(item)),
      createdAt: formatTime(item.createdAt),
      updatedAt: formatTime(item.updatedAt)
    });
  });
  styleExportSheet(detailSheet);

  // Sheet2：员工汇总（按与 Sheet1 相同的筛选结果聚合每个被贴人的各标签次数）
  interface SummaryEntry {
    targetName: string;
    targetDeptName: string;
    counts: Record<TagCode, number>;
    total: number;
  }
  const summaryMap = new Map<string, SummaryEntry>();
  list.forEach(item => {
    const key = item.targetUserId || item.targetName || "";
    if (!summaryMap.has(key)) {
      summaryMap.set(key, {
        targetName: item.targetName || "",
        targetDeptName: item.targetDeptName || "",
        counts: { sunny: 0, fresh: 0, responsible: 0, reliable: 0 },
        total: 0
      });
    }
    const entry = summaryMap.get(key)!;
    if (item.targetName) entry.targetName = item.targetName;
    if (item.targetDeptName) entry.targetDeptName = item.targetDeptName;
    if (item.tagCode && item.tagCode in entry.counts) {
      entry.counts[item.tagCode as TagCode] += 1;
    }
    entry.total += 1;
  });
  const summaryRows = [...summaryMap.entries()].sort(
    (a, b) =>
      b[1].total - a[1].total ||
      a[1].targetDeptName.localeCompare(b[1].targetDeptName, "zh-CN") ||
      a[0].localeCompare(b[0])
  );

  const summarySheet = workbook.addWorksheet(t("voteAdmin.sheetSummary"));
  summarySheet.columns = [
    { header: t("voteAdmin.target"), key: "targetName", width: 16 },
    { header: t("voteAdmin.targetDept"), key: "targetDeptName", width: 30 },
    { header: t("vote.tags.sunny"), key: "sunny", width: 10 },
    { header: t("vote.tags.fresh"), key: "fresh", width: 10 },
    { header: t("vote.tags.responsible"), key: "responsible", width: 10 },
    { header: t("vote.tags.reliable"), key: "reliable", width: 10 },
    { header: t("voteAdmin.totalCount"), key: "totalCount", width: 10 }
  ];
  summaryRows.forEach(([targetUserId, entry]) => {
    summarySheet.addRow({
      targetName: safeCell(entry.targetName || targetUserId),
      targetDeptName: safeCell(entry.targetDeptName),
      sunny: entry.counts.sunny,
      fresh: entry.counts.fresh,
      responsible: entry.counts.responsible,
      reliable: entry.counts.reliable,
      totalCount: entry.total
    });
  });
  styleExportSheet(summarySheet);

  return workbook;
};

const handleExport = async () => {
  if (exporting.value) return;
  exporting.value = true;
  try {
    // 前端按当前筛选条件全量请求所有分页数据，再自行生成双 Sheet Excel
    const list = await fetchAllRecordsForExport();
    if (!list.length) {
      ElMessage.warning(t("voteAdmin.exportEmpty"));
      return;
    }
    const workbook = buildExportWorkbook(list);
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${t("voteAdmin.exportFileName")}_${dayjs().format(
      "YYYYMMDD"
    )}.xlsx`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    ElMessage.success(t("voteAdmin.exportSuccess"));
  } catch (error: any) {
    ElMessage.error(error?.message || t("voteAdmin.exportFailed"));
  } finally {
    exporting.value = false;
  }
};

onMounted(() => {
  fetchDeptOptions();
  fetchList();
});
</script>

<style lang="scss" scoped>
.vote-admin-card {
  padding: 32px 32px 24px;
  background: #fff;
  border-radius: 16px;
  box-shadow: 0 2px 8px 0 #e5e6eb;
}

.vote-admin-header {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 16px;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.vote-admin-title {
  font-size: 28px;
  font-weight: 700;
  color: #303133;
}

.history-sub-bar {
  display: flex;
  align-items: center;
  padding: 14px 18px;
  margin-bottom: 20px;
  background: #f7f8fa;
  border-radius: 10px;
}

.bar-tip {
  font-size: 14px;
  line-height: 1.6;
  color: #606266;
}

.filter-bar {
  padding: 16px 18px;
  margin-bottom: 20px;
  background: #fafbfc;
  border: 1px solid #f0f1f3;
  border-radius: 12px;
}

.filter-form {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
}

.filter-form :deep(.el-form-item) {
  margin-right: 0;
  margin-bottom: 0;
}

.filter-form :deep(.el-form-item__label) {
  font-size: 13px;
  color: #606266;
}

.filter-form :deep(.el-input),
.filter-form :deep(.el-select) {
  width: 176px;
}

.filter-form :deep(.vote-date-range) {
  width: 240px;
}

.filter-item-actions {
  margin-left: auto;
}

.vote-admin-table {
  width: 100%;
  font-size: 14px;
}

.vote-user-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.vote-user-name {
  font-weight: 600;
  color: #303133;
}

.vote-dept-text {
  overflow: hidden;
  font-size: 12px;
  color: #909399;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vote-admin-empty {
  padding: 40px 0;
  font-size: 16px;
  color: #888;
  text-align: center;
}

.vote-admin-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

/* ===== 移动端适配 ===== */
.is-mobile {
  .vote-admin-card {
    padding: 16px 12px 12px;
  }

  .vote-admin-header {
    margin-bottom: 12px;
  }

  .vote-admin-title {
    font-size: 20px;
  }

  .history-sub-bar {
    padding: 12px;
  }

  .bar-tip {
    font-size: 13px;
  }

  .filter-bar {
    padding: 12px;
  }

  .filter-form {
    flex-direction: column;
    gap: 10px;
    align-items: stretch;
  }

  .filter-form :deep(.el-form-item) {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    width: 100%;
  }

  .filter-form :deep(.el-form-item__label) {
    justify-content: flex-start;
    width: auto !important;
    padding: 0 0 4px;
  }

  .filter-form :deep(.el-form-item__content) {
    margin-left: 0 !important;
  }

  .filter-form :deep(.el-input),
  .filter-form :deep(.el-select),
  .filter-form :deep(.vote-date-range) {
    width: 100% !important;
  }

  .filter-item-actions :deep(.el-form-item__content) {
    display: flex;
    flex-wrap: nowrap;
    gap: 8px;
  }

  .filter-item-actions :deep(.el-button) {
    flex: 1;
    min-width: 0;
    margin-left: 0;
  }

  .vote-admin-pagination {
    justify-content: center;
    overflow-x: auto;
  }

  .vote-admin-pagination :deep(.el-pagination) {
    flex-wrap: wrap;
    justify-content: center;
  }
}
</style>
