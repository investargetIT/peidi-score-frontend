<template>
  <div :class="{ 'is-mobile': isMobile }">
    <el-card class="vote-admin-card" shadow="never">
      <div class="vote-admin-header">
        <div class="vote-admin-title">
          <span class="vote-admin-title-icon">
            <el-icon><DataAnalysis /></el-icon>
          </span>
          <span>{{ t("voteAdmin.title") }}</span>
        </div>
        <div class="vote-admin-actions">
          <div class="vote-admin-stats">
            <div class="vote-admin-stat">
              <span class="vote-admin-stat-num">{{ summary.targetCount }}</span>
              <span class="vote-admin-stat-label">
                {{ t("voteAdmin.summaryTargets") }}
              </span>
            </div>
            <div class="vote-admin-stat">
              <span class="vote-admin-stat-num">{{ summary.tagCount }}</span>
              <span class="vote-admin-stat-label">
                {{ t("voteAdmin.summaryVotes") }}
              </span>
            </div>
          </div>
          <el-button
            type="primary"
            round
            class="vote-admin-export-btn"
            :icon="Download"
            :loading="exporting"
            @click="handleExport"
          >
            {{ t("voteAdmin.export") }}
          </el-button>
        </div>
      </div>

      <div class="vote-admin-toolbar">
        <el-input
          v-model="targetKeyword"
          class="vote-admin-search"
          clearable
          :prefix-icon="Search"
          :placeholder="t('voteAdmin.targetPlaceholder')"
        />
        <el-input
          v-model="voterKeyword"
          class="vote-admin-search"
          clearable
          :prefix-icon="Search"
          :placeholder="t('voteAdmin.voterPlaceholder')"
        />
      </div>

      <div class="vote-admin-table-wrap">
        <el-table
          v-loading="loading"
          :data="visibleRows"
          class="vote-admin-table"
          header-row-class-name="exchange-header"
          height="max(320px, calc(100vh - 430px))"
          style="width: 100%"
        >
          <template #empty>
            <el-empty
              :image-size="64"
              :description="
                isSearching ? t('voteAdmin.noMatch') : t('voteAdmin.empty')
              "
            />
          </template>
          <el-table-column :label="t('voteAdmin.target')" min-width="160">
            <template #default="scope">
              <div class="vote-target-cell">
                <span class="vote-target-avatar">
                  {{ (scope.row.targetName || "-").slice(0, 1) }}
                </span>
                <span class="vote-target-name">
                  {{ scope.row.targetName || "-" }}
                </span>
              </div>
            </template>
          </el-table-column>
          <el-table-column :label="t('voteAdmin.voterTag')" min-width="380">
            <template #default="scope">
              <div class="vote-agg-lines">
                <div
                  v-for="voter in scope.row.voters"
                  :key="voter.voterKey"
                  class="vote-agg-line"
                >
                  <span class="vote-voter-item">
                    <i class="vote-voter-dot"></i>
                    <span class="vote-voter-name" :title="voter.voterName">
                      {{ voter.voterName || "-" }}
                    </span>
                  </span>
                  <span class="vote-voter-tags">
                    <el-tag
                      v-for="code in voter.tags"
                      :key="code"
                      :type="tagTypeOf(code)"
                      size="small"
                      round
                      effect="light"
                    >
                      {{ tagLabelByCode(code) }}
                    </el-tag>
                  </span>
                </div>
              </div>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { ElMessage } from "element-plus";
import { DataAnalysis, Download, Search } from "@element-plus/icons-vue";
import { match } from "pinyin-pro";
import dayjs from "dayjs";
import ExcelJS from "exceljs";
import { getVoteAdminTagPage, type VoteAdminTagRecord } from "@/api/vote";

const { t } = useI18n();

/** 固定标签展示顺序：阳光 → 保鲜 → 担当 → 靠谱 */
const TAG_ORDER = ["sunny", "fresh", "responsible", "reliable"];
const TAG_TYPE_MAP: Record<string, TagType> = {
  sunny: "warning",
  fresh: "success",
  responsible: "primary",
  reliable: "danger"
};
/** 全量请求时每页条数（服务端 pageSize 硬上限 100） */
const FULL_PAGE_SIZE = 100;

type TagType = "primary" | "success" | "warning" | "danger" | "info";

interface VoterTagItem {
  voterKey: string;
  voterName: string;
  /** 该用户贴的标签编码（已按固定顺序排序） */
  tags: string[];
}

interface TargetRow {
  targetKey: string;
  targetName: string;
  /** 所有贴过该被贴人的用户及其标签，一行对应一人 */
  voters: VoterTagItem[];
}

const loading = ref(false);
const exporting = ref(false);
const rows = ref<TargetRow[]>([]);
// 搜索关键字：被投人 / 投票人分开输入（各自支持拼音与首字母）
const targetKeyword = ref("");
const voterKeyword = ref("");
const isSearching = computed(
  () => !!(targetKeyword.value.trim() || voterKeyword.value.trim())
);

const tagLabelByCode = (code?: string) => {
  const value = String(code || "");
  if (!value) return "";
  const key = `vote.tags.${value}`;
  const text = t(key);
  return text === key ? value : text;
};

const tagTypeOf = (code?: string): TagType =>
  (code && TAG_TYPE_MAP[code]) || "info";

const tagSortIndex = (code: string) => {
  const index = TAG_ORDER.indexOf(code);
  return index === -1 ? TAG_ORDER.length : index;
};

/** 顶部统计：被贴人数、贴标签总次数 */
const summary = computed(() => ({
  targetCount: rows.value.length,
  tagCount: rows.value.reduce(
    (sum, row) =>
      sum + row.voters.reduce((acc, voter) => acc + voter.tags.length, 0),
    0
  )
}));

/** 全量分页拉取所有贴标签明细（投票为一次性活动，直接取全量后前端聚合） */
const fetchAllRecords = async (): Promise<VoteAdminTagRecord[]> => {
  const all: VoteAdminTagRecord[] = [];
  let pageNo = 1;
  let total = 0;
  do {
    const res: any = await getVoteAdminTagPage({
      pageNo,
      pageSize: FULL_PAGE_SIZE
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
  } while ((pageNo - 1) * FULL_PAGE_SIZE < total);
  return all;
};

/** 按被贴人聚合：第一列被贴人，第二列贴标签人（一人一行），第三列对应标签 */
const buildRows = (list: VoteAdminTagRecord[]): TargetRow[] => {
  const targetMap = new Map<
    string,
    {
      targetName: string;
      voters: Map<string, { voterName: string; tags: Set<string> }>;
    }
  >();

  list.forEach(item => {
    const targetKey = String(item.targetUserId || item.targetName || "");
    if (!targetKey) return;
    if (!targetMap.has(targetKey)) {
      targetMap.set(targetKey, {
        targetName: item.targetName || "",
        voters: new Map()
      });
    }
    const target = targetMap.get(targetKey)!;
    if (item.targetName) target.targetName = item.targetName;

    const voterKey = String(item.voterId || item.voterName || "");
    if (!voterKey) return;
    if (!target.voters.has(voterKey)) {
      target.voters.set(voterKey, {
        voterName: item.voterName || "",
        tags: new Set()
      });
    }
    const voter = target.voters.get(voterKey)!;
    if (item.voterName) voter.voterName = item.voterName;
    if (item.tagCode) voter.tags.add(String(item.tagCode));
  });

  return [...targetMap.entries()]
    .map(([targetKey, target]) => {
      const voters: VoterTagItem[] = [...target.voters.entries()]
        .map(([voterKey, voter]) => ({
          voterKey,
          voterName: voter.voterName,
          tags: [...voter.tags].sort(
            (a, b) => tagSortIndex(a) - tagSortIndex(b) || a.localeCompare(b)
          )
        }))
        .sort(
          (a, b) =>
            a.voterName.localeCompare(b.voterName, "zh-CN") ||
            a.voterKey.localeCompare(b.voterKey)
        );
      return {
        targetKey,
        targetName: target.targetName || targetKey,
        voters
      };
    })
    .sort(
      (a, b) =>
        a.targetName.localeCompare(b.targetName, "zh-CN") ||
        a.targetKey.localeCompare(b.targetKey)
    );
};

/** 姓名匹配：中文包含、拼音全拼、拼音首字母 */
const matchName = (name: string, term: string) => {
  if (!name || !term) return false;
  const text = name.toLowerCase();
  if (text.includes(term)) return true;
  const result = match(text, term);
  return !!(result && result.length);
};

/** 搜索过滤后的表格数据：被投人关键字过滤行，投票人关键字过滤投票人 */
const visibleRows = computed(() => {
  const targetTerm = targetKeyword.value.trim().toLowerCase();
  const voterTerm = voterKeyword.value.trim().toLowerCase();
  if (!targetTerm && !voterTerm) return rows.value;
  return rows.value
    .filter(row => !targetTerm || matchName(row.targetName, targetTerm))
    .map(row => ({
      ...row,
      voters: voterTerm
        ? row.voters.filter(voter => matchName(voter.voterName, voterTerm))
        : row.voters
    }))
    .filter(row => row.voters.length > 0);
});

const fetchAll = async () => {
  loading.value = true;
  try {
    const list = await fetchAllRecords();
    rows.value = buildRows(list);
  } catch (error: any) {
    rows.value = [];
    ElMessage.error(error?.message || t("voteAdmin.loadFailed"));
  } finally {
    loading.value = false;
  }
};

/** 导出防 Excel 公式注入：以 = + - @ 等开头的文本前置单引号 */
const safeCell = (value?: unknown) => {
  const text = value === null || value === undefined ? "" : String(value);
  return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
};

/** 组装导出数据：与页面表格一致（被贴人 / 贴标签人 / 标签） */
const buildExportWorkbook = (list: TargetRow[]) => {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Peidi Score System";
  workbook.created = new Date();

  // 网格线（浅灰细边框）
  const GRID_BORDER: Partial<ExcelJS.Borders> = {
    top: { style: "thin", color: { argb: "FFD0D7E2" } },
    left: { style: "thin", color: { argb: "FFD0D7E2" } },
    bottom: { style: "thin", color: { argb: "FFD0D7E2" } },
    right: { style: "thin", color: { argb: "FFD0D7E2" } }
  };
  const tagCount = TAG_ORDER.length;
  const totalColumns = 2 + tagCount * 2;
  // 列布局：被投人 | 4 个票数汇总 | 投票人 | 4 个标签勾选
  const voterCol = 2 + tagCount;

  const sheet = workbook.addWorksheet(t("voteAdmin.sheetDetail"));
  sheet.columns = [
    { header: t("voteAdmin.target"), key: "targetName", width: 18 },
    ...TAG_ORDER.map(code => ({
      header: t("voteAdmin.tagTotal", { tag: tagLabelByCode(code) }),
      key: `total_${code}`,
      width: 12
    })),
    { header: t("voteAdmin.voter"), key: "voterName", width: 18 },
    ...TAG_ORDER.map(code => ({
      header: tagLabelByCode(code),
      key: `tag_${code}`,
      width: 10
    }))
  ];

  // 每个投票人一行；记录每个被投人的行区间（用于合并被投人/票数列 + 斑马线）
  const targetBlocks: Array<{ startRow: number; endRow: number }> = [];
  let nextRow = 2; // 第 1 行为表头
  list.forEach(row => {
    if (!row.voters.length) return;
    const startRow = nextRow;
    // 该被投人各标签累计票数
    const tagTotals: Record<string, number> = {};
    TAG_ORDER.forEach(code => {
      tagTotals[code] = row.voters.filter(voter =>
        voter.tags.includes(code)
      ).length;
    });
    row.voters.forEach(voter => {
      const rowData: Record<string, any> = {
        targetName: safeCell(row.targetName || "-"),
        voterName: safeCell(voter.voterName || "-")
      };
      TAG_ORDER.forEach(code => {
        rowData[`tag_${code}`] = voter.tags.includes(code) ? "✓" : "";
        rowData[`total_${code}`] = tagTotals[code];
      });
      sheet.addRow(rowData);
      nextRow += 1;
    });
    targetBlocks.push({ startRow, endRow: nextRow - 1 });
  });

  // 表头样式
  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF2563EB" }
  };
  headerRow.alignment = { vertical: "middle", horizontal: "center" };
  headerRow.height = 24;
  for (let col = 1; col <= totalColumns; col++) {
    headerRow.getCell(col).border = GRID_BORDER;
  }

  // 斑马线：按被投人分组交替浅灰底（第 2、4、6… 组），区分相邻被投人区块
  targetBlocks.forEach(({ startRow, endRow }, blockIndex) => {
    if (blockIndex % 2 === 0) return;
    for (let r = startRow; r <= endRow; r++) {
      const row = sheet.getRow(r);
      for (let col = 1; col <= totalColumns; col++) {
        row.getCell(col).fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFF5F7FB" }
        };
      }
    }
  });

  // 数据行样式：被投人/投票人左对齐，其余居中；票数列加粗；全部加网格线
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    row.font = { size: 11 };
    row.height = 20;
    for (let col = 1; col <= totalColumns; col++) {
      const cell = row.getCell(col);
      cell.alignment = {
        vertical: "middle",
        horizontal: col === 1 || col === voterCol ? "left" : "center"
      };
      cell.border = GRID_BORDER;
      // 票数汇总列（被投人右侧 4 列）加粗
      if (col >= 2 && col <= 1 + tagCount) {
        cell.font = { size: 11, bold: true };
      }
    }
  });

  // 合并同一被投人的行：第一列被投人 + 右侧 4 个标签票数汇总列，纵向居中
  targetBlocks.forEach(({ startRow, endRow }) => {
    const mergeCol = (col: number, horizontal: "left" | "center") => {
      if (endRow > startRow) {
        sheet.mergeCells(startRow, col, endRow, col);
      }
      const cell = sheet.getCell(startRow, col);
      cell.alignment = { vertical: "middle", horizontal };
      cell.border = GRID_BORDER;
    };
    mergeCol(1, "left");
    TAG_ORDER.forEach((code, index) => {
      const col = 2 + index;
      mergeCol(col, "center");
      sheet.getCell(startRow, col).font = { size: 11, bold: true };
    });
  });

  // 冻结首行（表头固定）；不做自动筛选（合并单元格会导致按被投人筛选漏行）
  sheet.views = [{ state: "frozen", ySplit: 1 }];

  // 自适应列宽（上限 50）
  sheet.columns?.forEach(column => {
    let maxLength = 0;
    column.eachCell?.({ includeEmpty: true }, cell => {
      const length = cell.value ? String(cell.value).length : 0;
      if (length > maxLength) maxLength = length;
    });
    const current = column.width || 10;
    column.width = Math.min(Math.max(maxLength + 2, current), 50);
  });

  return workbook;
};

const handleExport = async () => {
  if (exporting.value) return;
  if (!rows.value.length) {
    ElMessage.warning(t("voteAdmin.exportEmpty"));
    return;
  }
  exporting.value = true;
  try {
    const workbook = buildExportWorkbook(rows.value);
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
  fetchAll();
});
onBeforeUnmount(() => {
  mobileMediaQuery?.removeEventListener("change", handleMobileChange);
});
</script>

<style lang="scss" scoped>
.vote-admin-card {
  padding: 28px 28px 24px;
  background: #fff;
  border: 1px solid #eef0f6;
  border-radius: 20px;
  box-shadow: 0 14px 34px -26px rgb(30 41 59 / 45%);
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
  display: inline-flex;
  gap: 10px;
  align-items: center;
  font-size: 26px;
  font-weight: 700;
  color: #1f2937;
}

.vote-admin-title-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  font-size: 18px;
  color: #fff;
  background: linear-gradient(135deg, #6366f1 0%, #a855f7 100%);
  border-radius: 10px;
  box-shadow: 0 6px 14px rgb(99 102 241 / 30%);
}

.vote-admin-actions {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
}

/* 导出 Excel 按钮：Excel 专属绿 */
.vote-admin-export-btn {
  --el-button-text-color: #fff;
  --el-button-bg-color: #107c41;
  --el-button-border-color: #107c41;
  --el-button-hover-text-color: #fff;
  --el-button-hover-bg-color: #1a9a55;
  --el-button-hover-border-color: #1a9a55;
  --el-button-active-text-color: #fff;
  --el-button-active-bg-color: #0b5c30;
  --el-button-active-border-color: #0b5c30;
  --el-button-disabled-text-color: #fff;
  --el-button-disabled-bg-color: #8cc7a4;
  --el-button-disabled-border-color: #8cc7a4;

  font-weight: 600;
}

.vote-admin-stats {
  display: inline-flex;
  flex: none;
  gap: 8px;
  align-items: center;
}

.vote-admin-stat {
  display: inline-flex;
  gap: 6px;
  align-items: baseline;
  padding: 6px 12px;
  background: #f7f8fc;
  border-radius: 999px;
}

.vote-admin-stat-num {
  font-size: 16px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1;
  color: #6366f1;
}

.vote-admin-stat-label {
  font-size: 12px;
  color: #909399;
}

.vote-admin-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  margin-bottom: 14px;
}

.vote-admin-search {
  width: 320px;
}

.vote-admin-search :deep(.el-input__wrapper) {
  background: #f7f8fc;
  border-radius: 12px;
  box-shadow: none;
  transition:
    background-color 0.2s ease,
    box-shadow 0.2s ease;
}

.vote-admin-search :deep(.el-input__wrapper:hover) {
  box-shadow: 0 0 0 1px #c7d2fe inset;
}

.vote-admin-search :deep(.el-input__wrapper.is-focus) {
  background: #fff;
  box-shadow: 0 0 0 1.5px #a5b4fc inset;
}

.vote-admin-table-wrap {
  overflow: hidden;
  border: 1px solid #eef0f6;
  border-radius: 14px;
}

.vote-admin-table {
  --el-table-border-color: #f0f2f7;
  --el-table-header-bg-color: #f7f8fc;
  --el-table-row-hover-bg-color: #f7f9ff;

  width: 100%;
  font-size: 14px;
}

.vote-admin-table :deep(thead th.el-table__cell) {
  padding: 12px 16px;
  font-size: 13px;
  font-weight: 600;
  color: #64748b;
  background: #f7f8fc;
}

.vote-admin-table :deep(tbody td.el-table__cell) {
  padding: 12px 16px;
  vertical-align: top;
}

.vote-target-cell {
  display: flex;
  gap: 8px;
  align-items: center;
  height: 28px;
}

.vote-target-avatar {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  font-size: 12px;
  font-weight: 700;
  color: #fff;
  background: linear-gradient(135deg, #6366f1 0%, #a855f7 100%);
  border-radius: 50%;
}

.vote-target-name {
  overflow: hidden;
  font-size: 14px;
  font-weight: 600;
  color: #1f2937;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 第二列（贴标签人）与第三列（标签）逐行一一对应 */
.vote-agg-lines {
  display: flex;
  flex-direction: column;
}

.vote-agg-line {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 8px;
  align-items: center;
  min-height: 28px;
  padding: 2px 0;
}

.vote-voter-item {
  display: inline-flex;
  flex: none;
  gap: 6px;
  align-items: center;
  max-width: 180px;
}

.vote-voter-tags {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
  min-width: 0;
}

.vote-voter-dot {
  flex: none;
  width: 6px;
  height: 6px;
  background: linear-gradient(135deg, #818cf8, #c084fc);
  border-radius: 50%;
}

.vote-voter-name {
  overflow: hidden;
  font-size: 14px;
  font-weight: 500;
  color: #303133;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ===== 移动端适配 ===== */
.is-mobile {
  .vote-admin-card {
    padding: 16px 12px 12px;
    border-radius: 16px;
  }

  .vote-admin-header {
    margin-bottom: 12px;
  }

  .vote-admin-title {
    font-size: 20px;
  }

  .vote-admin-title-icon {
    width: 30px;
    height: 30px;
    font-size: 15px;
    border-radius: 8px;
  }

  .vote-admin-stat {
    padding: 4px 10px;
  }

  .vote-admin-stat-num {
    font-size: 14px;
  }

  .vote-admin-search {
    width: 100%;
  }

  .vote-admin-table {
    font-size: 13px;
  }

  .vote-admin-table :deep(thead th.el-table__cell),
  .vote-admin-table :deep(tbody td.el-table__cell) {
    padding: 10px 12px;
  }

  .vote-agg-line,
  .vote-target-cell {
    height: 26px;
  }
}
</style>
