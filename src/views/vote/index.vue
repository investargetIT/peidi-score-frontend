<template>
  <div class="vote-page">
    <!-- 管理员（后端 hrAdmin 或前端投票管理白名单）可在投票栏目内切换「投票 / 投票管理」 -->
    <div v-if="isVoteAdmin" class="vote-view-tabs">
      <button
        type="button"
        class="vote-view-tab"
        :class="{ 'is-active': activeView === 'vote' }"
        @click="activeView = 'vote'"
      >
        <el-icon><Medal /></el-icon>
        <span>{{ t("vote.title") }}</span>
      </button>
      <button
        type="button"
        class="vote-view-tab"
        :class="{ 'is-active': activeView === 'admin' }"
        @click="activeView = 'admin'"
      >
        <el-icon><DataAnalysis /></el-icon>
        <span>{{ t("voteAdmin.title") }}</span>
      </button>
    </div>

    <template v-if="activeView === 'vote'">
      <!-- 顶部渐变头图 -->
      <section class="vote-hero">
        <div class="vote-hero-main">
          <h1 class="vote-hero-title">
            <span class="vote-hero-icon">
              <el-icon><Medal /></el-icon>
            </span>
            <span>{{ t("vote.title") }}</span>
          </h1>
          <p class="vote-hero-desc">{{ t("vote.subBarTip") }}</p>
        </div>

        <div class="vote-stats">
          <div class="vote-stat">
            <span class="vote-stat-value">{{ candidateCount }}</span>
            <span class="vote-stat-label">{{ t("vote.statPeople") }}</span>
          </div>
          <div class="vote-stat">
            <span class="vote-stat-value">{{ deptCount }}</span>
            <span class="vote-stat-label">{{ t("vote.statDepts") }}</span>
          </div>
        </div>
      </section>

      <div class="vote-panel">
        <div class="vote-toolbar">
          <el-input
            v-model="keyword"
            class="vote-search"
            clearable
            :prefix-icon="Search"
            :placeholder="t('vote.searchPlaceholder')"
          />
          <div
            class="vote-dept-filter"
            :class="{ 'is-filtered': activeDept !== 'all' }"
          >
            <span class="vote-dept-filter-label">
              <el-icon><OfficeBuilding /></el-icon>
              <span>{{ t("vote.deptLabel") }}</span>
            </span>
            <el-select
              v-model="activeDept"
              class="vote-dept-select"
              popper-class="vote-dept-popper"
            >
              <el-option
                v-for="option in deptOptions"
                :key="option.key"
                :label="option.label"
                :value="option.key"
              />
            </el-select>
          </div>
          <label class="vote-only-voted" :class="{ 'is-active': onlyVoted }">
            <el-switch v-model="onlyVoted" size="small" />
            <span>{{
              t("vote.onlyMyVotes", { count: myVotedPeopleCount })
            }}</span>
          </label>
        </div>

        <div
          v-if="!loading && !loadError && !canVote"
          class="vote-no-permission"
        >
          {{ t("vote.noVotePermission") }}
        </div>

        <!-- 加载骨架屏 -->
        <div v-if="loading" class="vote-skeleton">
          <div v-for="g in 2" :key="g" class="vote-dept">
            <div class="vote-skeleton-head"></div>
            <div class="vote-grid">
              <div
                v-for="i in 8"
                :key="i"
                class="vote-person vote-skeleton-card"
              >
                <div class="vote-skeleton-top">
                  <div class="vote-skeleton-avatar"></div>
                  <div
                    class="vote-skeleton-line vote-skeleton-line--name"
                  ></div>
                </div>
                <div class="vote-skeleton-line"></div>
              </div>
            </div>
          </div>
        </div>

        <div v-else-if="loadError" class="vote-empty">
          <el-empty :description="t('vote.loadFailed')">
            <el-button type="primary" round @click="loadVoteData">
              {{ t("vote.retry") }}
            </el-button>
          </el-empty>
        </div>

        <div v-else-if="visibleGroups.length === 0" class="vote-empty">
          <el-empty
            :description="onlyVoted ? t('vote.emptyMyVotes') : t('vote.empty')"
          />
        </div>

        <template v-else>
          <section
            v-for="group in visibleGroups"
            :key="group.key"
            class="vote-dept"
          >
            <header class="vote-dept-head">
              <div class="vote-dept-name">{{ group.name }}</div>
              <div class="vote-dept-meta">
                <span class="vote-dept-count">
                  {{ t("vote.peopleCount", { count: group.people.length }) }}
                </span>
              </div>
            </header>

            <div class="vote-grid">
              <article
                v-for="person in group.people"
                :key="person.key"
                class="vote-person"
                :class="{ 'is-voted': personHasMyVote(person.key) }"
              >
                <div class="vote-person-top">
                  <div class="vote-avatar-wrap">
                    <span class="vote-avatar-ring">
                      <el-avatar
                        :size="40"
                        :src="person.avatar || Avatar"
                        class="vote-avatar"
                      >
                        {{ person.name.slice(-2) }}
                      </el-avatar>
                    </span>
                  </div>
                  <div class="vote-person-name" :title="person.name">
                    {{ person.name }}
                  </div>
                  <span v-if="person.isSelf" class="vote-self-badge">
                    {{ t("vote.selfBadge") }}
                  </span>
                </div>

                <!-- 文化标签：点击即贴（再点取消），每人最多选 2 项 -->
                <div class="vote-tag-options">
                  <button
                    v-for="tag in voteTags"
                    :key="tag.id"
                    type="button"
                    class="vote-tag-option"
                    :class="{
                      'is-active': isTagVotedByMe(person.key, tag.id),
                      'is-locked':
                        isTagOptionLocked(person.key, tag.id) ||
                        isSavingTarget(person.key)
                    }"
                    :disabled="!canVote || isSavingTarget(person.key)"
                    :aria-pressed="isTagVotedByMe(person.key, tag.id)"
                    @click="toggleTagVote(person, tag)"
                  >
                    <i
                      class="vote-tag-dot"
                      :class="`vote-tag-dot--${tag.type}`"
                    ></i>
                    <span class="vote-tag-option-name">
                      {{ tagName(tag.id) }}
                    </span>
                    <el-icon
                      v-if="isTagVotedByMe(person.key, tag.id)"
                      class="vote-tag-option-check"
                    >
                      <Check />
                    </el-icon>
                  </button>
                </div>
              </article>
            </div>
          </section>
        </template>
      </div>
    </template>

    <VoteTagManage v-else />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import {
  Check,
  DataAnalysis,
  Medal,
  OfficeBuilding,
  Search
} from "@element-plus/icons-vue";
import { match } from "pinyin-pro";
import Avatar from "@/assets/user.jpg";
import { message } from "@/utils/message";
import { getFileDownLoadPath } from "@/api/pmApi";
import { canAccessVoteAdmin } from "@/utils/permissionSettings";
import {
  getMyVoteTags,
  getVoteCandidates,
  saveVoteTags,
  type VoteCandidatesData,
  type VoteDeptOption
} from "@/api/vote";
import VoteTagManage from "./VoteTagManage.vue";

const { t } = useI18n();

/** 投票栏目视图：vote=员工贴标签，admin=投票管理（仅管理员可见） */
const activeView = ref<"vote" | "admin">("vote");
const isVoteAdmin = ref(canAccessVoteAdmin());

/** 服务端部门分组兜底 id（未匹配到部门） */
const UNASSIGNED_DEPT_ID = "UNASSIGNED";

type VoteTagType = "primary" | "success" | "warning" | "danger" | "info";

interface VoteTag {
  id: string;
  type: VoteTagType;
}

/** 文化标签兜底配置（接口返回 tags 后以接口为准） */
const DEFAULT_VOTE_TAGS: VoteTag[] = [
  { id: "sunny", type: "warning" },
  { id: "fresh", type: "success" },
  { id: "responsible", type: "primary" },
  { id: "reliable", type: "danger" }
];
const VALID_TAG_TYPES: VoteTagType[] = [
  "primary",
  "success",
  "warning",
  "danger",
  "info"
];

const tagName = (id: string) => t(`vote.tags.${id}`);

/** 对同一人最多贴几个标签 */
const MAX_TAGS_PER_PERSON = 2;

interface VotePerson {
  key: string;
  name: string;
  deptId: string;
  deptName: string;
  avatar: string;
  isSelf: boolean;
}

interface DeptGroup {
  key: string;
  /** 部门完整路径（上级 / 部门） */
  name: string;
  /** 分组顺序，与接口 departments 顺序一致 */
  order: number;
  people: VotePerson[];
}

//#region 我的贴标签记录（服务端存储，仅当前登录用户自己可见）
const myTagsMap = ref<Record<string, string[]>>({});
const savingTargetIds = ref<Set<string>>(new Set());
const canVote = ref(true);
const voteTags = ref<VoteTag[]>([...DEFAULT_VOTE_TAGS]);

const myVotesFor = (personKey: string): string[] =>
  myTagsMap.value[personKey] || [];
const personHasMyVote = (personKey: string) => myVotesFor(personKey).length > 0;
const isTagVotedByMe = (personKey: string, tagId: string) =>
  myVotesFor(personKey).includes(tagId);

/** 我已贴过标签的人数（用于「只看我贴过的」筛选与计数） */
const myVotedPeopleCount = computed(
  () => Object.values(myTagsMap.value).filter(tags => tags.length > 0).length
);

const isSavingTarget = (personKey: string) =>
  savingTargetIds.value.has(personKey);

const markSaving = (personKey: string, saving: boolean) => {
  const next = new Set(savingTargetIds.value);
  if (saving) next.add(personKey);
  else next.delete(personKey);
  savingTargetIds.value = next;
};

const setMyVotes = (personKey: string, tags: string[]) => {
  const next = { ...myTagsMap.value };
  if (tags.length) next[personKey] = tags;
  else delete next[personKey];
  myTagsMap.value = next;
};

/** 过滤非法/重复标签，并按上限截断 */
const normalizeTags = (raw: unknown): string[] => {
  const validIds = new Set(voteTags.value.map(tag => tag.id));
  const list = Array.isArray(raw) ? raw : [];
  return Array.from(
    new Set(list.map(id => String(id)).filter(id => validIds.has(id)))
  ).slice(0, MAX_TAGS_PER_PERSON);
};

const applyMineRecords = (records: unknown) => {
  const map: Record<string, string[]> = {};
  if (Array.isArray(records)) {
    records.forEach((item: any) => {
      const targetUserId =
        item?.targetUserId != null ? String(item.targetUserId) : "";
      if (!targetUserId) return;
      const tags = normalizeTags(item?.tags);
      if (tags.length) map[targetUserId] = tags;
    });
  }
  myTagsMap.value = map;
};

/** 该标签当前是否不可再贴：同一人最多贴 MAX_TAGS_PER_PERSON 项 */
const isTagOptionLocked = (personKey: string, tagId: string) => {
  if (isTagVotedByMe(personKey, tagId)) return false;
  return myVotesFor(personKey).length >= MAX_TAGS_PER_PERSON;
};

const toggleTagVote = async (person: VotePerson, tag: VoteTag) => {
  if (!canVote.value || isSavingTarget(person.key)) return;
  const prev = [...myVotesFor(person.key)];
  const index = prev.indexOf(tag.id);
  const adding = index === -1;
  if (adding && prev.length >= MAX_TAGS_PER_PERSON) {
    message(t("vote.tagLimitReached", { count: MAX_TAGS_PER_PERSON }), {
      type: "warning"
    });
    return;
  }
  const next = adding ? [...prev, tag.id] : prev.filter(id => id !== tag.id);
  const name = person.name;
  const label = tagName(tag.id);

  // 乐观更新；同一卡片请求返回前禁用点击，避免连续点击造成乱序覆盖
  setMyVotes(person.key, next);
  markSaving(person.key, true);
  try {
    const res: any = await saveVoteTags({
      targetUserId: person.key,
      tags: next
    });
    if (res?.code === 200) {
      setMyVotes(person.key, normalizeTags(res.data?.tags ?? next));
      message(
        adding
          ? t("vote.voteTagSuccess", { name, tag: label })
          : t("vote.voteTagCanceled", { name, tag: label }),
        { type: adding ? "success" : "info" }
      );
    } else {
      setMyVotes(person.key, prev);
      message(res?.msg || t("vote.saveFailed"), { type: "error" });
    }
  } catch (error: any) {
    setMyVotes(person.key, prev);
    message(error?.message || t("vote.saveFailed"), { type: "error" });
  } finally {
    markSaving(person.key, false);
  }
};
//#endregion

//#region 成员数据（服务端统一返回候选人 / 部门 / 统计）
const loading = ref(true);
const loadError = ref(false);
const keyword = ref("");
const activeDept = ref("all");
// 只看我已贴：仅展示我已贴过标签的成员
const onlyVoted = ref(false);
const candidateCount = ref(0);
const deptCount = ref(0);
const departments = ref<VoteDeptOption[]>([]);
const people = ref<VotePerson[]>([]);

/** 解析头像地址（兼容直接 URL 与历史 JSON 数组格式） */
const resolveAvatar = async (raw: unknown): Promise<string> => {
  if (!raw) return "";
  const file = typeof raw === "string" ? raw : JSON.stringify(raw);
  try {
    const parsed = JSON.parse(file);
    if (Array.isArray(parsed) && parsed.length > 0) {
      const objectName = parsed[0]?.response?.data || parsed[0]?.name;
      if (objectName) {
        const res: any = await getFileDownLoadPath({ objectName });
        if (res?.code === 200) return res.data || "";
      }
    }
    return "";
  } catch {
    // 非 JSON，说明本身就是图片地址
    return file;
  }
};

const applyCandidatesData = (data: Partial<VoteCandidatesData>) => {
  candidateCount.value = Number(data?.candidateCount) || 0;
  deptCount.value = Number(data?.deptCount) || 0;
  // 缺省视为可贴；接口明确 canVote=false 时禁用贴标签
  canVote.value = data?.canVote !== false;
  // 后端 hrAdmin 白名单同样可进入「投票管理」
  if (data?.hrAdmin === true) isVoteAdmin.value = true;

  if (Array.isArray(data?.tags) && data.tags.length) {
    voteTags.value = data.tags.map((tag: any) => ({
      id: String(tag.code),
      type: VALID_TAG_TYPES.includes(tag.colorType) ? tag.colorType : "info"
    }));
  }

  departments.value = Array.isArray(data?.departments)
    ? data.departments.map((dept: any) => ({
        deptId: String(dept?.deptId ?? UNASSIGNED_DEPT_ID),
        deptName: dept?.deptName || "",
        count: Number(dept?.count) || 0
      }))
    : [];

  const candidates = Array.isArray(data?.candidates) ? data.candidates : [];
  const avatarSources: unknown[] = [];
  people.value = candidates.map((emp: any, index: number) => {
    avatarSources.push(emp?.avatarUrl);
    return {
      key: String(emp?.userId ?? emp?.id ?? emp?.fullName ?? `emp-${index}`),
      name: emp?.fullName || emp?.name || "",
      deptId:
        emp?.deptId !== undefined && emp?.deptId !== null && emp?.deptId !== ""
          ? String(emp.deptId)
          : UNASSIGNED_DEPT_ID,
      deptName: emp?.deptName || "",
      avatar: "",
      isSelf: !!emp?.isSelf
    };
  });

  // 头像异步补齐，不阻塞成员列表展示；限制并发避免瞬间打爆下载接口
  const AVATAR_CONCURRENCY = 8;
  let avatarCursor = 0;
  const loadNextAvatar = async (): Promise<void> => {
    while (avatarCursor < avatarSources.length) {
      const index = avatarCursor++;
      const raw = avatarSources[index];
      if (!raw) continue;
      try {
        const url = await resolveAvatar(raw);
        if (url && people.value[index]) people.value[index].avatar = url;
      } catch {
        // 单个头像失败不影响列表
      }
    }
  };
  void Promise.all(
    Array.from({ length: AVATAR_CONCURRENCY }, () => loadNextAvatar())
  );
};

const loadVoteData = async () => {
  loading.value = true;
  loadError.value = false;
  try {
    const [candidatesRes, mineRes]: any[] = await Promise.all([
      getVoteCandidates(),
      getMyVoteTags()
    ]);
    if (candidatesRes?.code !== 200) {
      throw new Error(candidatesRes?.msg || t("vote.loadFailed"));
    }
    if (mineRes?.code !== 200) {
      throw new Error(mineRes?.msg || t("vote.loadFailed"));
    }
    applyCandidatesData(candidatesRes.data || {});
    applyMineRecords(mineRes.data);
  } catch (error) {
    console.error("获取投票数据失败:", error);
    loadError.value = true;
    people.value = [];
    departments.value = [];
    myTagsMap.value = {};
    candidateCount.value = 0;
    deptCount.value = 0;
  } finally {
    loading.value = false;
  }
};
//#endregion

//#region 按部门分组 + 搜索
const buildDeptGroups = (
  list: VotePerson[],
  deptList: VoteDeptOption[]
): DeptGroup[] => {
  const meta = new Map<string, { name: string; order: number }>();
  deptList.forEach((dept, index) => {
    meta.set(dept.deptId, { name: dept.deptName, order: index });
  });
  const groups = new Map<string, DeptGroup>();

  list.forEach(person => {
    const groupKey = person.deptId || UNASSIGNED_DEPT_ID;
    if (!groups.has(groupKey)) {
      const deptMeta = meta.get(groupKey);
      groups.set(groupKey, {
        key: groupKey,
        name: deptMeta?.name || person.deptName || t("vote.unassignedDept"),
        order: deptMeta?.order ?? Number.MAX_SAFE_INTEGER,
        people: []
      });
    }
    groups.get(groupKey)!.people.push(person);
  });

  const compareName = (a: VotePerson, b: VotePerson) =>
    a.name.localeCompare(b.name, "zh-CN");
  return [...groups.values()]
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, "zh-CN"))
    .map(group => ({
      ...group,
      people: [...group.people].sort(compareName)
    }));
};

const deptGroups = computed(() =>
  buildDeptGroups(people.value, departments.value)
);

watch(deptGroups, groups => {
  if (
    activeDept.value !== "all" &&
    !groups.some(group => group.key === activeDept.value)
  ) {
    activeDept.value = "all";
  }
});

const matchName = (name: string, term: string) => {
  if (!name || !term) return false;
  const text = name.toLowerCase();
  if (text.includes(term)) return true;
  const result = match(text, term);
  return !!(result && result.length);
};

const visibleGroups = computed(() => {
  const term = keyword.value.trim().toLowerCase();
  const selected = deptGroups.value.filter(
    group => activeDept.value === "all" || group.key === activeDept.value
  );
  return selected
    .map(group => ({
      ...group,
      people: group.people.filter(
        person =>
          (!onlyVoted.value || personHasMyVote(person.key)) &&
          (!term || matchName(person.name, term))
      )
    }))
    .filter(group => group.people.length > 0);
});

/** 部门下拉选项：使用接口返回的 departments（含人数） */
const deptOptions = computed(() => [
  {
    key: "all",
    label: `${t("vote.allDepts")} · ${t("vote.peopleCount", {
      count: candidateCount.value
    })}`
  },
  ...departments.value.map(dept => ({
    key: dept.deptId,
    label: `${dept.deptName || t("vote.unassignedDept")} · ${t(
      "vote.peopleCount",
      {
        count: dept.count
      }
    )}`
  }))
]);
//#endregion

onMounted(loadVoteData);
</script>

<style scoped>
@keyframes vote-shimmer {
  0% {
    background-position: 100% 0;
  }

  100% {
    background-position: -100% 0;
  }
}

/* ===== 移动端适配 ===== */
@media (width <= 768px) {
  .vote-page .vote-hero {
    gap: 16px;
    padding: 20px 18px;
    border-radius: 16px;
  }

  .vote-page .vote-hero-title {
    font-size: 26px;
  }

  .vote-page .vote-hero-desc {
    font-size: 13px;
  }

  .vote-page .vote-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    width: 100%;
  }

  .vote-page .vote-stat {
    min-width: 0;
    padding: 8px 6px;
    border-radius: 12px;
  }

  .vote-page .vote-stat-value {
    font-size: 20px;
  }

  .vote-page .vote-stat-label {
    font-size: 11px;
  }

  .vote-page .vote-panel {
    padding: 16px 12px 18px;
    border-radius: 16px;
  }

  .vote-page .vote-search,
  .vote-page .vote-dept-filter {
    flex: 1 1 100%;
    width: 100%;
  }

  .vote-page .vote-dept-select {
    flex: 1;
    width: auto;
    min-width: 0;
  }

  .vote-page .vote-only-voted {
    flex: 1 1 100%;
    justify-content: center;
  }

  .vote-page .vote-grid {
    grid-template-columns: 1fr;
    gap: 10px;
  }

  .vote-page .vote-person {
    padding: 10px 12px;
  }

  .vote-page .vote-dept-name {
    font-size: 15px;
  }

  .vote-page .vote-view-tabs {
    width: 100%;
  }

  .vote-page .vote-view-tab {
    flex: 1 1 0;
    justify-content: center;
  }
}

/* 投票栏目视图切换（投票 / 投票管理） */
.vote-view-tabs {
  display: inline-flex;
  gap: 4px;
  align-self: flex-start;
  padding: 4px;
  margin-bottom: 2px;
  background: #f1f5f9;
  border: 1px solid #eef0f3;
  border-radius: 12px;
}

.vote-view-tab {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  height: 36px;
  padding: 0 18px;
  font-family: inherit;
  font-size: 14px;
  font-weight: 500;
  color: #64748b;
  white-space: nowrap;
  cursor: pointer;
  background: transparent;
  border: none;
  border-radius: 9px;
  transition:
    color 0.2s ease,
    background-color 0.2s ease,
    box-shadow 0.2s ease;
}

.vote-view-tab:hover {
  color: #6366f1;
  background: rgb(255 255 255 / 70%);
}

.vote-view-tab.is-active {
  font-weight: 600;
  color: #6366f1;
  background: #fff;
  box-shadow: 0 2px 10px rgb(99 102 241 / 14%);
}

.vote-page {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 18px;
  width: auto;
}

/* ===== 顶部渐变头图 ===== */
.vote-hero {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  gap: 20px 28px;
  align-items: center;
  justify-content: space-between;
  padding: 26px 30px;
  overflow: hidden;
  color: #fff;
  background: radial-gradient(
      120% 160% at 0% 0%,
      rgb(56 189 248 / 42%) 0%,
      rgb(56 189 248 / 0%) 46%
    ),
    linear-gradient(120deg, #4f46e5 0%, #8b5cf6 50%, #ec4899 100%);
  border-radius: 20px;
  box-shadow: 0 22px 40px -24px rgb(99 102 241 / 75%);
}

.vote-hero::before {
  position: absolute;
  top: -80px;
  right: -40px;
  width: 220px;
  height: 220px;
  pointer-events: none;
  content: "";
  background: rgb(255 255 255 / 16%);
  border-radius: 50%;
}

.vote-hero::after {
  position: absolute;
  bottom: -110px;
  left: 28%;
  width: 260px;
  height: 260px;
  pointer-events: none;
  content: "";
  background: rgb(236 72 153 / 26%);
  border-radius: 50%;
}

.vote-hero-main {
  position: relative;
  z-index: 1;
  flex: 1 1 320px;
  min-width: 240px;
}

.vote-hero-title {
  display: flex;
  gap: 10px;
  align-items: center;
  margin: 0 0 8px;
  font-size: 32px;
  font-weight: 800;
  line-height: 1.2;
  letter-spacing: 0.02em;
}

.vote-hero-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  font-size: 20px;
  color: #fff;
  background: rgb(255 255 255 / 18%);
  backdrop-filter: blur(6px);
  border: 1px solid rgb(255 255 255 / 28%);
  border-radius: 12px;
}

.vote-hero-desc {
  max-width: 560px;
  margin: 0;
  font-size: 13.5px;
  line-height: 1.7;
  color: rgb(255 255 255 / 86%);
}

.vote-stats {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: repeat(2, minmax(76px, 1fr));
  gap: 10px;
}

.vote-stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
  align-items: center;
  min-width: 76px;
  padding: 10px 12px;
  background: rgb(255 255 255 / 14%);
  backdrop-filter: blur(8px);
  border: 1px solid rgb(255 255 255 / 24%);
  border-radius: 14px;
}

.vote-stat-value {
  font-size: 24px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  line-height: 1.2;
}

.vote-stat-label {
  font-size: 12px;
  color: rgb(255 255 255 / 82%);
  white-space: nowrap;
}

/* ===== 内容面板 ===== */
.vote-panel {
  padding: 22px 24px 24px;
  background: #fff;
  border: 1px solid #eef0f6;
  border-radius: 20px;
  box-shadow: 0 14px 34px -26px rgb(30 41 59 / 45%);
}

/* 工具栏 */
.vote-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  margin-bottom: 18px;
}

.vote-search {
  width: 280px;
}

/* 只看我已投 */
.vote-only-voted {
  display: inline-flex;
  flex: none;
  gap: 8px;
  align-items: center;
  height: 36px;
  padding: 0 14px;
  font-size: 13px;
  font-weight: 500;
  color: #4b5563;
  cursor: pointer;
  user-select: none;
  background: #fff;
  border: 1px solid #d7dcf0;
  border-radius: 12px;
  transition:
    background-color 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease;
}

.vote-only-voted:hover {
  border-color: #a5b4fc;
}

.vote-only-voted.is-active {
  font-weight: 600;
  color: #4f46e5;
  background: #eef2ff;
  border-color: #a5b4fc;
}

.vote-only-voted :deep(.el-switch) {
  --el-switch-on-color: #6366f1;
}

.vote-search :deep(.el-input__wrapper) {
  min-height: 36px;
  background: #f6f7fb;
  border-radius: 12px;
  box-shadow: none;
  transition:
    background-color 0.2s ease,
    box-shadow 0.2s ease;
}

.vote-search :deep(.el-input__wrapper:hover) {
  box-shadow: 0 0 0 1px #c7d2fe inset;
}

.vote-search :deep(.el-input__wrapper.is-focus) {
  background: #fff;
  box-shadow: 0 0 0 1.5px #a5b4fc inset;
}

/* 部门筛选：带「部门」标签的显式筛选框，选中后整框高亮 */
.vote-dept-filter {
  display: inline-flex;
  gap: 8px;
  align-items: center;
  width: 380px;
  height: 36px;
  padding: 0 6px 0 12px;
  background: #fff;
  border: 1px solid #d7dcf0;
  border-radius: 12px;
  transition:
    background-color 0.2s ease,
    border-color 0.2s ease,
    box-shadow 0.2s ease;
}

.vote-dept-filter:hover {
  border-color: #a5b4fc;
}

.vote-dept-filter:focus-within {
  border-color: #6366f1;
  box-shadow: 0 0 0 3px rgb(99 102 241 / 14%);
}

.vote-dept-filter.is-filtered {
  background: #f4f5ff;
  border-color: #a5b4fc;
}

.vote-dept-filter-label {
  display: inline-flex;
  flex: none;
  gap: 4px;
  align-items: center;
  font-size: 13px;
  font-weight: 600;
  color: #6366f1;
  white-space: nowrap;
}

.vote-dept-filter-label .el-icon {
  font-size: 14px;
}

.vote-dept-select {
  flex: 1;
  min-width: 0;
}

.vote-dept-select :deep(.el-select__wrapper) {
  min-height: 34px;
  padding: 0 8px 0 4px;
  background: transparent;
  border-radius: 8px;
  box-shadow: none;
}

.vote-dept-select :deep(.el-select__wrapper:hover),
.vote-dept-select :deep(.el-select__wrapper.is-focused) {
  background: transparent;
  box-shadow: none;
}

.vote-dept-select :deep(.el-select__placeholder) {
  font-weight: 600;
  color: #1f2937;
}

.vote-dept-select :deep(.el-select__placeholder.is-transparent) {
  font-weight: 400;
  color: #909399;
}

/* ===== 部门分组 ===== */
.vote-dept {
  margin-bottom: 22px;
}

.vote-dept:last-child {
  margin-bottom: 0;
}

.vote-dept-head {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.vote-dept-name {
  display: inline-flex;
  gap: 8px;
  align-items: center;
  min-width: 0;
  font-size: 16px;
  font-weight: 700;
  color: #1f2937;
  word-break: break-word;
}

.vote-dept-name::before {
  flex: none;
  width: 4px;
  height: 16px;
  content: "";
  background: linear-gradient(180deg, #6366f1, #ec4899);
  border-radius: 999px;
}

.vote-dept-meta {
  display: inline-flex;
  flex: none;
  gap: 6px;
  align-items: center;
}

.vote-dept-count {
  padding: 2px 10px;
  font-size: 12px;
  line-height: 18px;
  white-space: nowrap;
  border-radius: 999px;
}

.vote-dept-count {
  color: #6366f1;
  background: #eef2ff;
}

/* ===== 成员卡片 ===== */
.vote-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 14px;
}

.vote-person {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px;
  background: #fff;
  border: 1px solid #edf0f7;
  border-radius: 16px;
  box-shadow: 0 2px 6px rgb(15 23 42 / 4%);
  transition:
    transform 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease,
    box-shadow 0.2s ease;
}

.vote-person:hover {
  border-color: #c7d2fe;
  box-shadow: 0 16px 30px -22px rgb(99 102 241 / 60%);
  transform: translateY(-3px);
}

.vote-person.is-voted {
  background:
    linear-gradient(180deg, #f5f3ff 0%, #fdf2f8 100%) padding-box,
    linear-gradient(135deg, #6366f1 0%, #a855f7 52%, #ec4899 100%) border-box;
  border-color: transparent;
  box-shadow: 0 14px 28px -22px rgb(168 85 247 / 60%);
}

.vote-person.is-voted:hover {
  background:
    linear-gradient(#fff, #fff) padding-box,
    linear-gradient(135deg, #6366f1 0%, #a855f7 52%, #ec4899 100%) border-box;
}

.vote-person-top {
  display: flex;
  gap: 10px;
  align-items: center;
  min-width: 0;
}

.vote-avatar-wrap {
  position: relative;
  flex: none;
}

.vote-avatar-ring {
  display: inline-flex;
  padding: 2px;
  background: linear-gradient(135deg, #c7d2fe, #fbcfe8);
  border-radius: 50%;
  transition: background 0.2s ease;
}

.vote-person.is-voted .vote-avatar-ring {
  background: linear-gradient(135deg, #6366f1, #ec4899);
}

.vote-avatar {
  font-size: 13px;
  font-weight: 700;
  color: #6366f1;
  background: #eef2ff;
  border: 2px solid #fff;
}

.vote-person-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-size: 15px;
  font-weight: 600;
  color: #1f2937;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vote-self-badge {
  flex: none;
  padding: 1px 8px;
  font-size: 12px;
  font-weight: 600;
  line-height: 18px;
  color: #6366f1;
  background: #eef2ff;
  border: 1px solid #c7d2fe;
  border-radius: 999px;
}

/* 部门下拉弹层挂载在 body 下：选中 / 悬停色与投票模块的靛蓝主题一致 */
:global(.vote-dept-popper .el-select-dropdown__item.is-hovering) {
  background-color: #eef2ff;
}

:global(.vote-dept-popper .el-select-dropdown__item.is-selected) {
  color: #6366f1;
}

:global(.vote-dept-popper .el-select-dropdown__item.is-selected::after) {
  background-color: #6366f1;
}

/* ===== 卡片内的文化标签按钮 ===== */
.vote-tag-options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.vote-tag-option {
  display: flex;
  gap: 6px;
  align-items: center;
  height: 34px;
  padding: 0 10px;
  font-family: inherit;
  font-size: 13px;
  color: #4b5563;
  cursor: pointer;
  background: #f6f7fb;
  border: 1px solid transparent;
  border-radius: 10px;
  transition:
    color 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease;
}

.vote-tag-option:hover {
  color: #6366f1;
  background: #eef2ff;
  border-color: #e0e7ff;
}

.vote-tag-option.is-active {
  font-weight: 600;
  color: #4f46e5;
  background: #eef2ff;
  border-color: #a5b4fc;
}

.vote-tag-option.is-locked {
  cursor: not-allowed;
  opacity: 0.45;
}

.vote-tag-option:disabled {
  cursor: not-allowed;
}

.vote-tag-option.is-locked:hover {
  color: #4b5563;
  background: #f6f7fb;
  border-color: transparent;
}

.vote-tag-dot {
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.vote-tag-dot--primary {
  background: #409eff;
}

.vote-tag-dot--success {
  background: #67c23a;
}

.vote-tag-dot--warning {
  background: #e6a23c;
}

.vote-tag-dot--danger {
  background: #f56c6c;
}

.vote-tag-dot--info {
  background: #909399;
}

.vote-tag-option-name {
  flex: 1;
  overflow: hidden;
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vote-tag-option-check {
  flex: none;
  font-size: 13px;
}

/* 当前账号无贴标签资格提示 */
.vote-no-permission {
  padding: 8px 12px;
  margin-bottom: 14px;
  font-size: 13px;
  color: #b45309;
  background: #fffbeb;
  border: 1px solid #fde68a;
  border-radius: 10px;
}

/* 空态 */
.vote-empty {
  padding: 20px 0;
}

/* 加载骨架屏 */
.vote-skeleton-head,
.vote-skeleton-avatar,
.vote-skeleton-line {
  background: linear-gradient(90deg, #eef1f8 25%, #f9fafc 37%, #eef1f8 63%);
  background-size: 400% 100%;
  animation: vote-shimmer 1.4s ease infinite;
}

.vote-skeleton-head {
  width: 120px;
  height: 16px;
  margin-bottom: 12px;
  border-radius: 4px;
}

.vote-skeleton-card {
  pointer-events: none;
}

.vote-skeleton-card:hover {
  border-color: #edf0f7;
  box-shadow: 0 2px 6px rgb(15 23 42 / 4%);
  transform: none;
}

.vote-skeleton-avatar {
  flex: none;
  width: 40px;
  height: 40px;
  border-radius: 50%;
}

.vote-skeleton-top {
  display: flex;
  gap: 10px;
  align-items: center;
}

.vote-skeleton-line {
  width: 45%;
  height: 12px;
  border-radius: 4px;
}

.vote-skeleton-line--name {
  width: 30%;
  height: 14px;
}
</style>
