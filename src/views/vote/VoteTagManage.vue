<template>
  <div :class="{ 'is-mobile': isMobile }">
    <el-card class="vote-admin-card">
      <div class="vote-admin-header">
        <div class="vote-admin-title">{{ t("voteAdmin.title") }}</div>
      </div>

      <div class="history-sub-bar">
        <div class="bar-tip">{{ t("voteAdmin.titleTip") }}</div>
      </div>

      <el-table
        v-loading="loading"
        :data="rows"
        class="vote-admin-table"
        header-row-class-name="exchange-header"
        style="width: 100%"
      >
        <template #empty>
          <div class="vote-admin-empty">{{ t("voteAdmin.empty") }}</div>
        </template>
        <el-table-column :label="t('voteAdmin.target')" min-width="160">
          <template #default="scope">
            <span class="vote-target-name">{{
              scope.row.targetName || "-"
            }}</span>
          </template>
        </el-table-column>
        <el-table-column :label="t('voteAdmin.voter')" min-width="200">
          <template #default="scope">
            <div class="vote-agg-lines">
              <div
                v-for="voter in scope.row.voters"
                :key="voter.voterKey"
                class="vote-agg-line vote-voter-name"
                :title="voter.voterName"
              >
                {{ voter.voterName || "-" }}
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column :label="t('voteAdmin.tag')" min-width="220">
          <template #default="scope">
            <div class="vote-agg-lines">
              <div
                v-for="voter in scope.row.voters"
                :key="voter.voterKey"
                class="vote-agg-line vote-tag-line"
                :title="voter.tagText"
              >
                {{ voter.tagText }}
              </div>
            </div>
          </template>
        </el-table-column>
      </el-table>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { ElMessage } from "element-plus";
import { getVoteAdminTagPage, type VoteAdminTagRecord } from "@/api/vote";

const { t } = useI18n();

/** 固定标签展示顺序：阳光 → 保鲜 → 担当 → 靠谱 */
const TAG_ORDER = ["sunny", "fresh", "responsible", "reliable"];
/** 全量请求时每页条数（服务端 pageSize 硬上限 100） */
const FULL_PAGE_SIZE = 100;

interface VoterTagItem {
  voterKey: string;
  voterName: string;
  /** 该用户贴的标签文本（顿号分隔） */
  tagText: string;
}

interface TargetRow {
  targetKey: string;
  targetName: string;
  /** 所有贴过该被贴人的用户及其标签，一行对应一人 */
  voters: VoterTagItem[];
}

const loading = ref(false);
const rows = ref<TargetRow[]>([]);

const tagLabelByCode = (code?: string) => {
  const value = String(code || "");
  if (!value) return "";
  const key = `vote.tags.${value}`;
  const text = t(key);
  return text === key ? value : text;
};

const tagSortIndex = (code: string) => {
  const index = TAG_ORDER.indexOf(code);
  return index === -1 ? TAG_ORDER.length : index;
};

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
        .map(([voterKey, voter]) => {
          const tags = [...voter.tags].sort(
            (a, b) => tagSortIndex(a) - tagSortIndex(b) || a.localeCompare(b)
          );
          return {
            voterKey,
            voterName: voter.voterName,
            tagText: tags.map(tagLabelByCode).filter(Boolean).join("、")
          };
        })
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

.vote-admin-table {
  width: 100%;
  font-size: 14px;
}

.vote-admin-table :deep(.el-table__cell) {
  vertical-align: top;
}

.vote-target-name {
  display: inline-block;
  padding-top: 2px;
  font-weight: 600;
  color: #303133;
}

/* 第二列（贴标签人）与第三列（标签）逐行一一对应 */
.vote-agg-lines {
  display: flex;
  flex-direction: column;
}

.vote-agg-line {
  overflow: hidden;
  line-height: 26px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vote-voter-name {
  font-weight: 600;
  color: #303133;
}

.vote-tag-line {
  color: #4f46e5;
}

.vote-admin-empty {
  padding: 40px 0;
  font-size: 16px;
  color: #888;
  text-align: center;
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
    margin-bottom: 14px;
  }

  .bar-tip {
    font-size: 13px;
  }

  .vote-admin-table {
    font-size: 13px;
  }

  .vote-agg-line {
    line-height: 24px;
  }
}
</style>
