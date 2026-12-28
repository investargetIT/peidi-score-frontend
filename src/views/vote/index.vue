<template>
  <div class="vote-page">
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
          <span class="vote-stat-value">{{ people.length }}</span>
          <span class="vote-stat-label">{{ t("vote.statPeople") }}</span>
        </div>
        <div class="vote-stat">
          <span class="vote-stat-value">{{ deptGroups.length }}</span>
          <span class="vote-stat-label">{{ t("vote.statDepts") }}</span>
        </div>
        <div class="vote-stat">
          <span class="vote-stat-value">
            {{ myVoteCount }}/{{ MAX_TOTAL_VOTES }}
          </span>
          <span class="vote-stat-label">{{ t("vote.statMine") }}</span>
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

      <!-- 加载骨架屏 -->
      <div v-if="loading" class="vote-skeleton">
        <div v-for="g in 2" :key="g" class="vote-dept">
          <div class="vote-skeleton-head"></div>
          <div class="vote-grid">
            <div v-for="i in 8" :key="i" class="vote-person vote-skeleton-card">
              <div class="vote-skeleton-top">
                <div class="vote-skeleton-avatar"></div>
                <div class="vote-skeleton-line vote-skeleton-line--name"></div>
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

                <el-popover placement="bottom-end" :width="320" trigger="click">
                  <template #reference>
                    <el-button
                      class="vote-btn"
                      size="small"
                      round
                      type="primary"
                      :plain="!personHasMyVote(person.key)"
                      :icon="personHasMyVote(person.key) ? Check : PriceTag"
                    >
                      {{
                        personHasMyVote(person.key)
                          ? t("vote.voted")
                          : t("vote.vote")
                      }}
                    </el-button>
                  </template>

                  <div class="vote-tag-picker">
                    <div class="vote-tag-picker-head">
                      <span class="vote-tag-picker-title">
                        {{ t("vote.tagPickerTitle", { name: person.name }) }}
                      </span>
                      <span class="vote-tag-picker-quota">
                        {{ myVotesFor(person.key).length }}/{{
                          MAX_TAGS_PER_PERSON
                        }}
                      </span>
                    </div>
                    <div class="vote-tag-picker-tip">
                      {{ t("vote.tagPickerTip") }}
                    </div>
                    <div class="vote-tag-options">
                      <button
                        v-for="tag in VOTE_TAGS"
                        :key="tag.id"
                        type="button"
                        class="vote-tag-option"
                        :class="{
                          'is-active': isTagVotedByMe(person.key, tag.id),
                          'is-locked': isTagOptionLocked(person.key, tag.id)
                        }"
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
                  </div>
                </el-popover>
              </div>

              <!-- 只展示我已投的标签，位置按最多 3 个标签预留 -->
              <div class="vote-person-tags">
                <template v-if="myVotesFor(person.key).length">
                  <el-tag
                    v-for="tagId in myVotesFor(person.key)"
                    :key="tagId"
                    :type="tagType(tagId)"
                    size="small"
                    round
                    effect="light"
                  >
                    {{ tagName(tagId) }}
                  </el-tag>
                </template>
                <span v-else class="vote-person-tags-empty">
                  {{ t("vote.noTagsYet") }}
                </span>
              </div>
            </article>
          </div>
        </section>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import {
  Check,
  Medal,
  OfficeBuilding,
  PriceTag,
  Search
} from "@element-plus/icons-vue";
import { match } from "pinyin-pro";
import Avatar from "@/assets/user.jpg";
import { message } from "@/utils/message";
import {
  getDeptTree,
  getEnumTypeList,
  getFileDownLoadPath,
  getUserList
} from "@/api/pmApi";
import { filterExcludedEmployees } from "@/utils/employeeFilter";
import { buildDeptPathMap } from "@/utils/dept";
import { getCurrentUserId } from "@/utils/permissionSettings";

const { t } = useI18n();

/** 佩蒂智创（杭州）基地名称：与管理员仪表盘组织树上「佩蒂智创」分组同口径 */
const HANGZHOU_SITE = "佩蒂智创（杭州）宠物科技有限公司";
/** 未匹配到部门树时的分组兜底 key */
const UNASSIGNED_KEY = "__unassigned__";
/** 投票记录本地存储：{ [投票人 id]: { [候选人 key]: [tagId, ...] } } */
const VOTE_STORAGE_KEY = "peidi-vote-records-v2";

type VoteTagType = "primary" | "success" | "warning" | "danger" | "info";

interface VoteTag {
  id: string;
  type: VoteTagType;
}

/** 可投标签：投票实际投的是标签，每个标签算 1 票 */
const VOTE_TAGS: VoteTag[] = [
  { id: "reliable", type: "primary" },
  { id: "efficient", type: "success" },
  { id: "pro", type: "primary" },
  { id: "creative", type: "warning" },
  { id: "helpful", type: "success" },
  { id: "vibe", type: "danger" },
  { id: "detail", type: "info" },
  { id: "newcomer", type: "warning" }
];

const tagName = (id: string) => t(`vote.tags.${id}`);
const tagType = (id: string): VoteTagType =>
  VOTE_TAGS.find(tag => tag.id === id)?.type || "info";

/** 每个投票人最多投多少票（标签总数） */
const MAX_TOTAL_VOTES = 6;
/** 每个投票人最多给多少人投票 */
const MAX_VOTED_PEOPLE = 5;
/** 每个投票人对同一人最多投几票（标签） */
const MAX_TAGS_PER_PERSON = 3;

interface VotePerson {
  key: string;
  name: string;
  deptId: string;
  avatar: string;
}

interface DeptGroup {
  key: string;
  /** 部门完整路径（上级 / 部门），用于分组标题 */
  name: string;
  /** 部门树中的顺序，保证分组顺序与组织树一致 */
  order: number;
  people: VotePerson[];
}

//#region 投票状态（本地存储）
const voterId = getCurrentUserId() || "guest";

const loadVoteStore = (): Record<string, Record<string, string[]>> => {
  try {
    const parsed = JSON.parse(localStorage.getItem(VOTE_STORAGE_KEY) || "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed
      : {};
  } catch {
    return {};
  }
};

const voteStore =
  ref<Record<string, Record<string, string[]>>>(loadVoteStore());

const myVotesFor = (personKey: string): string[] => {
  const tags = voteStore.value[voterId]?.[personKey];
  return Array.isArray(tags) ? tags : [];
};
const personHasMyVote = (personKey: string) => myVotesFor(personKey).length > 0;
const isTagVotedByMe = (personKey: string, tagId: string) =>
  myVotesFor(personKey).includes(tagId);

const myVoteCount = computed(() => {
  const mine = voteStore.value[voterId];
  if (!mine) return 0;
  return Object.values(mine).reduce(
    (sum, tags) => sum + (Array.isArray(tags) ? tags.length : 0),
    0
  );
});

/** 我已投过票的人数（用于「最多给 N 个人投票」限制） */
const myVotedPeopleCount = computed(() => {
  const mine = voteStore.value[voterId];
  if (!mine) return 0;
  return Object.values(mine).filter(tags => Array.isArray(tags) && tags.length)
    .length;
});

/** 该标签当前是否不可再投：同一人最多 3 票、最多给 5 个人投票 */
const isTagOptionLocked = (personKey: string, tagId: string) => {
  if (isTagVotedByMe(personKey, tagId)) return false;
  if (myVoteCount.value >= MAX_TOTAL_VOTES) return true;
  const mine = myVotesFor(personKey);
  if (mine.length >= MAX_TAGS_PER_PERSON) return true;
  return mine.length === 0 && myVotedPeopleCount.value >= MAX_VOTED_PEOPLE;
};

const toggleTagVote = (person: VotePerson, tag: VoteTag) => {
  const mine: Record<string, string[]> = {
    ...(voteStore.value[voterId] || {})
  };
  const current = Array.isArray(mine[person.key]) ? [...mine[person.key]] : [];
  const index = current.indexOf(tag.id);
  const name = person.name;
  const label = tagName(tag.id);
  if (index > -1) {
    current.splice(index, 1);
    message(t("vote.voteTagCanceled", { name, tag: label }), { type: "info" });
  } else {
    // 限制：最多投 MAX_TOTAL_VOTES 票；同一人最多 MAX_TAGS_PER_PERSON 票；最多给 MAX_VOTED_PEOPLE 个人投票
    if (current.length >= MAX_TAGS_PER_PERSON) {
      message(t("vote.tagLimitReached", { count: MAX_TAGS_PER_PERSON }), {
        type: "warning"
      });
      return;
    }
    if (myVoteCount.value >= MAX_TOTAL_VOTES) {
      message(t("vote.totalLimitReached", { count: MAX_TOTAL_VOTES }), {
        type: "warning"
      });
      return;
    }
    if (current.length === 0 && myVotedPeopleCount.value >= MAX_VOTED_PEOPLE) {
      message(t("vote.peopleLimitReached", { count: MAX_VOTED_PEOPLE }), {
        type: "warning"
      });
      return;
    }
    current.push(tag.id);
    message(t("vote.voteTagSuccess", { name, tag: label }), {
      type: "success"
    });
  }
  if (current.length) {
    mine[person.key] = current;
  } else {
    delete mine[person.key];
  }
  voteStore.value = { ...voteStore.value, [voterId]: mine };
  try {
    localStorage.setItem(VOTE_STORAGE_KEY, JSON.stringify(voteStore.value));
  } catch {
    // 存储不可用（无痕模式 / 配额已满）时仅保留本次会话的投票状态
  }
};
//#endregion

//#region 成员数据（口径同管理员仪表盘组织树）
const loading = ref(true);
const loadError = ref(false);
const keyword = ref("");
const activeDept = ref("all");
// 只看我已投：仅展示我已投过标签的成员
const onlyVoted = ref(false);
const people = ref<VotePerson[]>([]);
const deptTree = ref<any[]>([]);

const fetchDeptTreeData = async (): Promise<any[]> => {
  try {
    const res: any = await getDeptTree();
    if (Array.isArray(res?.data)) return res.data;
    return Array.isArray(res) ? res : [];
  } catch (error) {
    console.warn("获取部门组织架构失败，投票页按「全部成员」展示:", error);
    return [];
  }
};

/** 当前管理员可见基地的 data_source 过滤串（口径同管理员仪表盘人员树） */
const fetchManageDataSourceValue = async (): Promise<string> => {
  const uid = getCurrentUserId();
  if (!uid) return "";
  try {
    const res: any = await getEnumTypeList({ type: `${uid}Manage` });
    if (res?.code === 200 && Array.isArray(res.data)) {
      return res.data.map((item: any) => item.value).join("&#&");
    }
  } catch (error) {
    console.warn("获取管理员可见基地失败，回退为全部人员:", error);
  }
  return "";
};

const fetchEmployeeRecords = async (): Promise<any[]> => {
  const dataSourceValue = await fetchManageDataSourceValue();
  if (dataSourceValue) {
    const res: any = await getUserList({
      pageNo: 1,
      pageSize: 10000,
      searchStr: JSON.stringify([
        {
          searchName: "data_source",
          searchType: "equals",
          searchValue: dataSourceValue
        }
      ])
    });
    const records = res?.data?.records;
    if (Array.isArray(records) && records.length > 0) return records;
  }
  // 兜底：与积分排行榜一致，拉全量人员后在前端按基地过滤
  const res: any = await getUserList({ pageNo: 1, pageSize: 100000 });
  return Array.isArray(res?.data?.records) ? res.data.records : [];
};

/** 解析头像地址（与管理员仪表盘同一套头像解析逻辑） */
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

const loadVoteData = async () => {
  loading.value = true;
  loadError.value = false;
  try {
    const [tree, records] = await Promise.all([
      fetchDeptTreeData(),
      fetchEmployeeRecords()
    ]);
    deptTree.value = tree;
    // 与管理员仪表盘组织树保持一致：仅取佩蒂智创基地员工，并应用统一排除名单（如「沈皓钰2」）
    const hangzhouEmployees = filterExcludedEmployees(records).filter(
      (emp: any) => (emp.site || "") === HANGZHOU_SITE
    );
    const avatarSources: unknown[] = [];
    people.value = hangzhouEmployees.map((emp: any, index: number) => {
      avatarSources.push(emp.avatarUrl);
      return {
        key: String(emp.userId ?? emp.id ?? emp.fullName ?? `emp-${index}`),
        name: emp.fullName || emp.name || "",
        deptId: emp.deptId != null ? String(emp.deptId) : "",
        avatar: ""
      };
    });
    // 头像异步补齐，不阻塞成员列表展示
    avatarSources.forEach((raw, index) => {
      if (!raw) return;
      resolveAvatar(raw)
        .then(url => {
          if (url && people.value[index]) people.value[index].avatar = url;
        })
        .catch(() => {});
    });
  } catch (error) {
    console.error("获取投票成员失败:", error);
    loadError.value = true;
    people.value = [];
  } finally {
    loading.value = false;
  }
};
//#endregion

//#region 按部门分组 + 搜索
const buildDeptOrderMap = (tree: any[]): Map<string, number> => {
  const order = new Map<string, number>();
  let index = 0;
  const walk = (nodes: any[]) => {
    (nodes || []).forEach(node => {
      if (!node) return;
      if (node.deptId !== undefined && node.deptId !== null) {
        order.set(String(node.deptId), index++);
      }
      walk(node.children || []);
    });
  };
  walk(tree);
  return order;
};

const buildDeptGroups = (list: VotePerson[], tree: any[]): DeptGroup[] => {
  const pathMap = buildDeptPathMap(tree);
  const orderMap = buildDeptOrderMap(tree);
  const hasTree = pathMap.size > 0;
  const groups = new Map<string, DeptGroup>();

  list.forEach(person => {
    const chain = person.deptId ? pathMap.get(person.deptId) : undefined;
    const matched = !!(chain && chain.length);
    const groupKey = matched ? `dept:${person.deptId}` : UNASSIGNED_KEY;
    if (!groups.has(groupKey)) {
      const fallbackName = hasTree
        ? t("vote.unassignedDept")
        : t("vote.allMembers");
      groups.set(groupKey, {
        key: groupKey,
        name: matched ? chain!.join(" / ") : fallbackName,
        order: matched
          ? (orderMap.get(person.deptId) ?? Number.MAX_SAFE_INTEGER)
          : Number.MAX_SAFE_INTEGER,
        people: []
      });
    }
    groups.get(groupKey)!.people.push(person);
  });

  const compareName = (a: VotePerson, b: VotePerson) =>
    a.name.localeCompare(b.name, "zh-CN");
  return [...groups.values()]
    .sort((a, b) => a.order - b.order)
    .map(group => ({
      ...group,
      people: [...group.people].sort(compareName)
    }));
};

const deptGroups = computed(() =>
  buildDeptGroups(people.value, deptTree.value)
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

/** 部门下拉选项：带上人数，便于快速辨认 */
const deptOptions = computed(() => [
  {
    key: "all",
    label: `${t("vote.allDepts")} · ${t("vote.peopleCount", {
      count: people.value.length
    })}`
  },
  ...deptGroups.value.map(group => ({
    key: group.key,
    label: `${group.name} · ${t("vote.peopleCount", {
      count: group.people.length
    })}`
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
    grid-template-columns: repeat(3, minmax(0, 1fr));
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
  grid-template-columns: repeat(3, minmax(76px, 1fr));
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

.vote-person-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
  min-height: 22px;
}

.vote-person-tags-empty {
  font-size: 12px;
  color: #c0c4cc;
}

.vote-btn {
  flex: none;
  min-width: 74px;
}

/* 未投：浅紫底描边，hover 渐变实心；已投：紫粉渐变实心 */
.vote-btn.el-button--primary.is-plain {
  color: #6366f1;
  background: #eef2ff;
  border-color: #c7d2fe;
}

.vote-btn.el-button--primary.is-plain:hover {
  color: #fff;
  background: linear-gradient(135deg, #6366f1 0%, #a855f7 100%);
  border-color: transparent;
}

.vote-btn.el-button--primary:not(.is-plain) {
  background: linear-gradient(135deg, #6366f1 0%, #a855f7 52%, #ec4899 100%);
  border-color: transparent;
  box-shadow: 0 8px 14px -8px rgb(139 92 246 / 75%);
}

.vote-btn.el-button--primary:not(.is-plain):hover {
  filter: brightness(1.06);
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

/* ===== 标签投票弹层 ===== */
.vote-tag-picker-head {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 4px;
}

.vote-tag-picker-title {
  font-size: 14px;
  font-weight: 700;
  color: #1f2937;
}

.vote-tag-picker-quota {
  flex: none;
  padding: 1px 8px;
  font-size: 12px;
  font-weight: 600;
  color: #6366f1;
  background: #eef2ff;
  border-radius: 999px;
}

.vote-tag-picker-tip {
  margin-bottom: 10px;
  font-size: 12px;
  color: #909399;
}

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
