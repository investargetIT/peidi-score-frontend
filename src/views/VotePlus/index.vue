<template>
  <div class="pvote-shell">
    <header class="pvote-topbar">
      <div class="pvote-brand">
        <div class="pvote-brand-mark">P</div>
        <div class="pvote-brand-text">
          <span class="brand-name">佩蒂股份</span>
          <span class="brand-en">PEIDI</span>
        </div>
      </div>
      <div class="pvote-topbar-right">
        <el-dropdown v-if="username" trigger="click">
          <div class="pvote-welcome">
            <el-icon><UserFilled /></el-icon>
            <span
              >欢迎回来，<b>{{ username }}</b></span
            >
            <el-icon class="dropdown-arrow"><ArrowDown /></el-icon>
          </div>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item @click="handleExit">
                <span class="text-[14px] py-[5px]">退出登录</span>
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
      </div>
    </header>

    <main class="pvote-main">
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
            <span class="vote-hero-sheen" aria-hidden="true"></span>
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
              <div class="vote-stat">
                <span class="vote-stat-value">{{ myVotedPeopleCount }}</span>
                <span class="vote-stat-label">{{ t("vote.statTagged") }}</span>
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
                :class="{ 'is-filtered': isDeptFiltered }"
              >
                <span class="vote-dept-filter-label">
                  <el-icon><OfficeBuilding /></el-icon>
                  <span>{{ t("vote.deptLabel") }}</span>
                </span>
                <el-select
                  v-model="activeDepts"
                  class="vote-dept-select"
                  popper-class="vote-dept-popper"
                  multiple
                  collapse-tags
                  collapse-tags-tooltip
                  :max-collapse-tags="1"
                  clearable
                  :placeholder="allDeptOptionLabel"
                >
                  <el-option-group
                    v-for="group in deptOptionGroups"
                    :key="group.label"
                    :label="group.label"
                  >
                    <el-option
                      v-for="option in group.options"
                      :key="option.key"
                      :label="option.label"
                      :value="option.key"
                    />
                  </el-option-group>
                </el-select>
                <button
                  v-if="isDeptFiltered"
                  class="vote-dept-clear"
                  type="button"
                  :title="t('vote.clearDept')"
                  @click="clearDeptFilter"
                >
                  <el-icon><CircleClose /></el-icon>
                  <span>{{ t("vote.clearDept") }}</span>
                </button>
              </div>
              <label
                class="vote-only-voted"
                :class="{ 'is-active': onlyVoted }"
              >
                <el-switch v-model="onlyVoted" size="small" />
                <span>{{
                  t("vote.onlyMyVotes", { count: myVotedPeopleCount })
                }}</span>
              </label>
              <label
                class="vote-only-voted"
                :class="{ 'is-active': onlyNotVoted }"
              >
                <el-switch v-model="onlyNotVoted" size="small" />
                <span>{{
                  t("vote.onlyNotVoted", { count: myNotVotedPeopleCount })
                }}</span>
              </label>
              <label
                class="vote-only-voted"
                :class="{ 'is-active': onlyNotFull }"
              >
                <el-switch v-model="onlyNotFull" size="small" />
                <span>{{
                  t("vote.onlyNotFull", { count: myNotFullPeopleCount })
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

            <div v-else-if="visibleColumns.length === 0" class="vote-empty">
              <el-empty :description="voteEmptyText" />
            </div>

            <template v-else>
              <div class="vote-board">
                <section
                  v-for="column in visibleColumns"
                  :key="column.key"
                  class="vote-board-col"
                >
                  <header class="vote-board-head">
                    <span class="vote-board-title">{{ column.label }}</span>
                    <span class="vote-board-meta">
                      <span class="vote-board-count">
                        {{ t("vote.peopleCount", { count: column.count }) }}
                      </span>
                      <span class="vote-board-tagged">
                        {{
                          t("vote.taggedCount", { count: column.taggedCount })
                        }}
                      </span>
                    </span>
                  </header>

                  <div class="vote-board-body">
                    <div
                      v-if="column.groups.length === 0"
                      class="vote-board-empty"
                    >
                      {{ voteEmptyText }}
                    </div>
                    <section
                      v-for="group in column.groups"
                      :key="group.key"
                      class="vote-dept"
                    >
                      <header class="vote-dept-head">
                        <div class="vote-dept-name">{{ group.name }}</div>
                        <div class="vote-dept-meta">
                          <span class="vote-dept-count">
                            {{
                              t("vote.peopleCount", {
                                count: group.people.length
                              })
                            }}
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
                  </div>
                </section>
              </div>
            </template>
          </div>
        </template>

        <VoteTagManage v-else />
      </div>
    </main>

    <footer class="pvote-footer">
      {{ new Date().getFullYear() }} 佩蒂股份
    </footer>

    <el-backtop
      class="pvote-backtop"
      :right="24"
      :bottom="24"
      :visibility-height="240"
    >
      <span class="pvote-backtop-btn" :title="t('vote.backToTop')">
        <el-icon><Top /></el-icon>
      </span>
    </el-backtop>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import {
  ArrowDown,
  Check,
  CircleClose,
  DataAnalysis,
  Medal,
  OfficeBuilding,
  Search,
  Top,
  UserFilled
} from "@element-plus/icons-vue";
import { ElMessageBox } from "element-plus";
import { emitter } from "@/utils/mitt";
import { clearRememberedCreds, removeToken } from "@/utils/auth";
import { match } from "pinyin-pro";
import Avatar from "@/assets/user.jpg";
import { message } from "@/utils/message";
import { getDeptTree, getFileDownLoadPath, getUserList } from "@/api/pmApi";
import { buildDeptPathMap } from "@/utils/dept";
import { canAccessVoteAdmin } from "@/utils/permissionSettings";
import {
  getMyVoteTags,
  getVoteCandidates,
  saveVoteTags,
  type VoteCandidatesData,
  type VoteDeptOption
} from "@/api/vote";
import VoteTagManage from "./VoteTagManage.vue";
import {
  DEPT_PERSON_ORDER_RULES,
  DEPT_SORT_RULES,
  EMPLOYEE_DEPT_OVERRIDES,
  HIDDEN_DEPT_KEYWORDS,
  HIDDEN_EMPLOYEE_NAMES,
  KEEP_NAMES_IN_HIDDEN_DEPT,
  OTHER_TOP_GROUP,
  TOP_GROUP_ORDER
} from "./config";

const { t } = useI18n();

/** 当前登录用户名 */
const username = computed(() => {
  try {
    const info = JSON.parse(localStorage.getItem("dataSource") || "{}");
    return info.username || "";
  } catch {
    return "";
  }
});

/** 清理登录态并跳转登录页：钉钉环境走本地 /login 自动免登；普通浏览器走 /login_ → 统一登录门户 */
const performLogout = () => {
  localStorage.setItem("pridi-unLoginUrl", "/pvote/index");
  clearRememberedCreds();
  removeToken();
  document.cookie.split(";").forEach(cookie => {
    document.cookie = cookie
      .replace(/^ +/, "")
      .replace(/=.*/, "=;expires=" + new Date().toUTCString() + ";path=/");
  });
  const isDingTalk = navigator.userAgent.includes("DingTalk");
  window.location.href = `${window.location.origin}/#/${
    isDingTalk ? "login" : "login_"
  }`;
};

/** 退出登录（用户主动点击，带二次确认） */
const handleExit = async () => {
  try {
    await ElMessageBox.confirm("确定要退出登录吗？", "提示", {
      confirmButtonText: "确定",
      cancelButtonText: "取消",
      type: "warning"
    });
    performLogout();
  } catch {
    // 用户取消，不做任何操作
  }
};

/** token 失效 / 被踢（http 拦截器触发 emitter.emit("logout")）：自动清理并回到登录页 */
const handleForcedLogout = () => {
  performLogout();
};

/** 投票栏目视图：vote=员工贴标签，admin=投票管理（仅管理员可见） */
/** 投票 / 投票管理 视图切换持久化（刷新后保持当前视图，不回落到投票界面） */
const VOTE_VIEW_STORAGE_KEY = "voteActiveView";
const readStoredView = (): "vote" | "admin" => {
  try {
    return sessionStorage.getItem(VOTE_VIEW_STORAGE_KEY) === "admin"
      ? "admin"
      : "vote";
  } catch {
    return "vote";
  }
};
const activeView = ref<"vote" | "admin">(readStoredView());
const isVoteAdmin = ref(canAccessVoteAdmin());

watch(activeView, view => {
  try {
    sessionStorage.setItem(VOTE_VIEW_STORAGE_KEY, view);
  } catch {
    // 忽略存储失败（隐私模式等）
  }
});

/** 服务端部门分组兜底 id（未匹配到部门） */
const UNASSIGNED_DEPT_ID = "UNASSIGNED";

// 展示规则配置（隐藏部门/保留名单/分栏顺序/排序定制）统一维护在 ./config.ts

/** 姓名归一化：去掉空白与零宽字符，避免接口姓名带不可见字符导致匹配失败 */
const normalizeEmployeeName = (name?: string) =>
  String(name || "")
    .split("")
    .filter(char => {
      const code = char.charCodeAt(0);
      return (
        !/\s/.test(char) &&
        !(code >= 0x200b && code <= 0x200f) &&
        code !== 0xfeff
      );
    })
    .join("")
    .trim();

/** 虚拟部门（员工部门映射定制）deptId 前缀 */
const CUSTOM_DEPT_PREFIX = "__custom_dept__:";

/** 查找员工的自定义部门映射（见 config.ts 的 EMPLOYEE_DEPT_OVERRIDES） */
const getEmployeeDeptOverride = (name?: string) => {
  const normalized = normalizeEmployeeName(name);
  if (!normalized) return undefined;
  return EMPLOYEE_DEPT_OVERRIDES.find(
    item => normalizeEmployeeName(item.name) === normalized
  );
};

/** 隐藏部门中需要保留展示的员工（支持空白/零宽差异与包含匹配） */
const isKeptHiddenEmployee = (name?: string) => {
  const target = normalizeEmployeeName(name);
  if (!target) return false;
  return KEEP_NAMES_IN_HIDDEN_DEPT.some(keyword => {
    const key = normalizeEmployeeName(keyword);
    return !!key && (target === key || target.includes(key));
  });
};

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
  /** 入职日期（YYYY-MM-DD；空串表示未维护） */
  hireDate: string;
}

interface VoteDeptOptionWithTop extends VoteDeptOption {
  /** 顶层分组：前台 / 中台 / 后台 / 集团管理中心 / 其他 */
  topGroup: string;
  /** 原始排序（接口 departments 顺序） */
  order: number;
}

interface DeptGroup {
  key: string;
  /** 部门完整路径（上级 / 部门） */
  name: string;
  /** 顶层分组：前台 / 中台 / 后台 / 集团管理中心 / 其他 */
  topGroup: string;
  /** 分组顺序（按顶层分组 + departments 顺序） */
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
/** 部门筛选已选部门 ID 列表；空数组 = 全部部门 */
const activeDepts = ref<string[]>([]);
const isDeptFiltered = computed(() => activeDepts.value.length > 0);
const clearDeptFilter = () => {
  activeDepts.value = [];
};
// 只看我已贴 / 只看我没贴 / 只看我没投满（三者互斥）：仅展示对应范围的成员
const onlyVoted = ref(false);
const onlyNotVoted = ref(false);
const onlyNotFull = ref(false);
const candidateCount = ref(0);
const deptCount = ref(0);
const departments = ref<VoteDeptOptionWithTop[]>([]);
const people = ref<VotePerson[]>([]);
/** 我还没投过的人数（用于「只看我没投过」筛选与计数） */
const myNotVotedPeopleCount = computed(
  () => people.value.filter(person => !personHasMyVote(person.key)).length
);
/** 我还没投满（不足最大标签数）的人数（用于「只看我没投满」筛选与计数） */
const myNotFullPeopleCount = computed(
  () =>
    people.value.filter(
      person => myVotesFor(person.key).length < MAX_TAGS_PER_PERSON
    ).length
);
watch(onlyVoted, value => {
  if (value) {
    onlyNotVoted.value = false;
    onlyNotFull.value = false;
  }
});
watch(onlyNotVoted, value => {
  if (value) {
    onlyVoted.value = false;
    onlyNotFull.value = false;
  }
});
watch(onlyNotFull, value => {
  if (value) {
    onlyVoted.value = false;
    onlyNotVoted.value = false;
  }
});
/** deptId → 部门组织树完整路径（来自 /attendance/dept/tree） */
const deptPathMap = ref<Map<string, string[]>>(new Map());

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

const topGroupRank = (group: string) => {
  const index = TOP_GROUP_ORDER.indexOf(group);
  return index === -1 ? TOP_GROUP_ORDER.length : index;
};

/** 分栏展示时去掉部门路径中的顶层前缀（如「前台 / 哈宠 / 设计」→「哈宠 / 设计」） */
const stripTopGroupName = (name: string, topGroup: string) => {
  if (!TOP_GROUP_ORDER.includes(topGroup)) return name;
  const prefix = `${topGroup} / `;
  return name.startsWith(prefix) ? name.slice(prefix.length) : name;
};

/** 依据部门树路径（缺失时退回接口 deptName）解析部门展示名 / 顶层分组 / 是否隐藏 */
const resolveDeptInfo = (deptId: string, fallbackName?: string) => {
  const chain = deptId ? deptPathMap.value.get(deptId) : undefined;
  let segments: string[] = [];
  if (chain && chain.length) {
    segments = chain;
  } else if (fallbackName) {
    segments = String(fallbackName)
      .split("/")
      .map(part => part.trim())
      .filter(Boolean);
  }
  const name = segments.length
    ? segments.join(" / ")
    : String(fallbackName || "");
  const first = segments[0] || "";
  const topGroup = TOP_GROUP_ORDER.includes(first) ? first : OTHER_TOP_GROUP;
  const hidden = segments.some(segment =>
    HIDDEN_DEPT_KEYWORDS.some(keyword => segment.includes(keyword))
  );
  return { name, topGroup, hidden, segments };
};

/** 拉取部门组织树并转换为 deptId → 路径映射（公开接口，失败降级为空 map） */
const fetchDeptTreeMapping = async (): Promise<Map<string, string[]>> => {
  try {
    const res: any = await getDeptTree();
    const tree = Array.isArray(res?.data)
      ? res.data
      : Array.isArray(res)
        ? res
        : [];
    return buildDeptPathMap(tree);
  } catch (error) {
    console.warn("获取部门组织架构失败，投票页退回接口 deptName 解析:", error);
    return new Map();
  }
};

/** 拉取全量员工入职日期映射：userId → hireDate（YYYY-MM-DD；空值表示未维护） */
const fetchHireDateMap = async (): Promise<Map<string, string>> => {
  const map = new Map<string, string>();
  try {
    const res: any = await getUserList({ pageNo: 1, pageSize: 10000 });
    const records = Array.isArray(res?.data?.records) ? res.data.records : [];
    records.forEach((item: any) => {
      const userId = item?.userId != null ? String(item.userId) : "";
      if (!userId) return;
      map.set(userId, String(item?.hireDate || "").slice(0, 10));
    });
  } catch (error) {
    console.warn("获取员工入职日期失败，投票页将按姓名排序:", error);
  }
  return map;
};

/**
 * 应用配置中的部门排序定制规则（config.ts 的 DEPT_SORT_RULES）：
 * 将 before 部门移动到 after 部门之前；仅同顶层分组内生效。
 */
const applyDeptSortRules = (list: VoteDeptOptionWithTop[]) => {
  (DEPT_SORT_RULES || []).forEach(rule => {
    const beforeIdx = list.findIndex(item => item.deptName === rule.before);
    const afterIdx = list.findIndex(item => item.deptName === rule.after);
    if (beforeIdx === -1 || afterIdx === -1 || beforeIdx < afterIdx) return;
    if (list[beforeIdx].topGroup !== list[afterIdx].topGroup) return;
    const [moved] = list.splice(beforeIdx, 1);
    const targetIdx = list.findIndex(item => item.deptName === rule.after);
    list.splice(targetIdx, 0, moved);
  });
  return list;
};

const applyCandidatesData = (
  data: Partial<VoteCandidatesData>,
  hireDateMap: Map<string, string> = new Map()
) => {
  // 缺省视为可贴；接口明确 canVote=false 时禁用贴标签
  canVote.value = data?.canVote !== false;
  // 后端 hrAdmin 白名单同样可进入「投票管理」
  if (data?.hrAdmin === true) isVoteAdmin.value = true;
  // 非管理员不允许停留在「投票管理」视图（如刷新恢复了旧视图）
  if (!isVoteAdmin.value && activeView.value === "admin") {
    activeView.value = "vote";
  }

  if (Array.isArray(data?.tags) && data.tags.length) {
    voteTags.value = data.tags.map((tag: any) => ({
      id: String(tag.code),
      type: VALID_TAG_TYPES.includes(tag.colorType) ? tag.colorType : "info"
    }));
  }

  // 1) 解析接口 departments 的展示名 / 顶层分组 / 隐藏标记
  const rawDepartments: any[] = Array.isArray(data?.departments)
    ? data.departments
    : [];
  const deptMetaMap = new Map<
    string,
    {
      name: string;
      topGroup: string;
      hidden: boolean;
      segments: string[];
      order: number;
    }
  >();
  rawDepartments.forEach((dept: any, index: number) => {
    const deptId = String(dept?.deptId ?? "");
    if (!deptId) return;
    const info = resolveDeptInfo(deptId, dept?.deptName);
    deptMetaMap.set(deptId, { ...info, order: index });
  });

  // 2) 过滤候选人：隐藏部门整组剔除，仅保留指定员工（归入「其他成员」分组）
  const candidates = Array.isArray(data?.candidates) ? data.candidates : [];
  const avatarSources: unknown[] = [];
  const nextPeople: VotePerson[] = [];
  const countMap = new Map<string, number>();
  /** 虚拟部门 deptId → 顶层分组（自定义部门映射，兜底生成部门条目时使用） */
  const customDeptTopGroup = new Map<string, string>();
  candidates.forEach((emp: any, index: number) => {
    const name = emp?.fullName || emp?.name || "";
    // 按姓名排除的账号（如「外包设计」）不展示
    if (
      HIDDEN_EMPLOYEE_NAMES.some(
        keyword =>
          normalizeEmployeeName(keyword) === normalizeEmployeeName(name)
      )
    ) {
      return;
    }
    const empDeptId =
      emp?.deptId !== undefined && emp?.deptId !== null && emp?.deptId !== ""
        ? String(emp.deptId)
        : "";
    // 员工部门映射定制（如钉钉组织树里不存在的虚拟部门）：优先于接口部门
    const deptOverride = getEmployeeDeptOverride(name);
    const rawDeptId = deptOverride
      ? `${CUSTOM_DEPT_PREFIX}${deptOverride.topGroup}:${deptOverride.deptName}`
      : empDeptId;
    if (deptOverride) {
      customDeptTopGroup.set(rawDeptId, deptOverride.topGroup);
    }
    const info = deptOverride
      ? {
          name: deptOverride.deptName,
          topGroup: deptOverride.topGroup,
          hidden: false
        }
      : empDeptId
        ? deptMetaMap.get(empDeptId) ||
          resolveDeptInfo(empDeptId, emp?.deptName)
        : resolveDeptInfo("", emp?.deptName);

    // 隐藏部门只过滤员工：保留名单内的人仍挂在原部门下（部门不丢）
    if (info.hidden && !isKeptHiddenEmployee(name)) return;
    const deptId = rawDeptId || UNASSIGNED_DEPT_ID;
    const deptName = info.name || t("vote.unassignedDept");

    countMap.set(deptId, (countMap.get(deptId) || 0) + 1);
    avatarSources.push(emp?.avatarUrl);
    const empUserId = emp?.userId != null ? String(emp.userId) : "";
    nextPeople.push({
      key: String(emp?.userId ?? emp?.id ?? emp?.fullName ?? `emp-${index}`),
      name,
      deptId,
      deptName,
      avatar: "",
      isSelf: !!emp?.isSelf,
      hireDate: (empUserId && hireDateMap.get(empUserId)) || ""
    });
  });
  people.value = nextPeople;

  // 3) 生成展示用部门列表：剔除隐藏 / 无人部门，补充「其他成员」分组，按顶层分组排序
  const deptEntries: VoteDeptOptionWithTop[] = [];
  /** deptId → 部门完整路径（含顶层），用于识别父子部门 */
  const deptChainMap = new Map<string, string[]>();
  rawDepartments.forEach((dept: any, index: number) => {
    const deptId = String(dept?.deptId ?? "");
    if (!deptId) return;
    const meta = deptMetaMap.get(deptId);
    if (!meta) return;
    // 隐藏部门只保留名单内员工，count>0 时部门分组照常展示
    const count = countMap.get(deptId) || 0;
    if (!count) return;
    deptChainMap.set(deptId, meta.segments || []);
    deptEntries.push({
      deptId,
      deptName: stripTopGroupName(
        meta.name || dept?.deptName || t("vote.unassignedDept"),
        meta.topGroup
      ),
      count,
      topGroup: meta.topGroup,
      order: index
    });
  });
  // 候选人里存在但接口 departments 未返回的部门，兜底补齐（保持原部门展示）
  nextPeople.forEach(person => {
    if (deptEntries.some(item => item.deptId === person.deptId)) return;
    const count = countMap.get(person.deptId) || 0;
    if (!count) return;
    const personDeptInfo = resolveDeptInfo(person.deptId, person.deptName);
    const topGroup =
      customDeptTopGroup.get(person.deptId) || personDeptInfo.topGroup;
    deptChainMap.set(person.deptId, personDeptInfo.segments || []);
    deptEntries.push({
      deptId: person.deptId,
      deptName: person.deptName || t("vote.unassignedDept"),
      count,
      topGroup,
      order: Number.MAX_SAFE_INTEGER
    });
  });
  // 每个部门内最早的入职日期（未维护的按最晚处理），用于部门排序
  const deptEarliestHire = new Map<string, string>();
  nextPeople.forEach(person => {
    if (!person.hireDate) return;
    const prev = deptEarliestHire.get(person.deptId);
    if (!prev || person.hireDate < prev) {
      deptEarliestHire.set(person.deptId, person.hireDate);
    }
  });
  const deptHireSortKey = (deptId: string) =>
    deptEarliestHire.get(deptId) || "9999-12-31";
  // 部门排序：同一部门分支（含未展示的中间父部门）下的部门排在一起，父部门在前；
  // 排序依据 = 整个部门分支（自身 + 所有后代）中最早的入职日期。
  // 例：前台 / 传统分销 本身无人不入列表，但 销售一组/销售二组/销售三组 仍按同一父级成组相邻；
  //     子部门入职更早时，父部门也会排在该分支前面。
  interface DeptPathNode {
    path: string;
    topGroup: string;
    item: VoteDeptOptionWithTop | null;
    children: DeptPathNode[];
    /** 子树内最早入职日期（无则 9999-12-31） */
    minHire: string;
  }
  const pathNodeMap = new Map<string, DeptPathNode>();
  const getDeptPathNode = (chain: string[]): DeptPathNode => {
    const pathKey = chain.join(" / ");
    let node = pathNodeMap.get(pathKey);
    if (!node) {
      node = {
        path: pathKey,
        topGroup: chain[0] || OTHER_TOP_GROUP,
        item: null,
        children: [],
        minHire: "9999-12-31"
      };
      pathNodeMap.set(pathKey, node);
    }
    return node;
  };
  deptEntries.forEach(item => {
    const rawChain = deptChainMap.get(item.deptId) || [];
    const chain =
      rawChain.length && TOP_GROUP_ORDER.includes(rawChain[0])
        ? rawChain
        : [item.topGroup, ...(rawChain.length ? rawChain : [item.deptName])];
    let parentNode: DeptPathNode | null = null;
    for (let i = 0; i < chain.length; i++) {
      const node = getDeptPathNode(chain.slice(0, i + 1));
      if (parentNode && !parentNode.children.includes(node)) {
        parentNode.children.push(node);
      }
      parentNode = node;
    }
    if (parentNode) {
      parentNode.item = item;
      parentNode.minHire = deptHireSortKey(item.deptId);
    }
  });
  const rootPathNodes = [...pathNodeMap.values()].filter(
    node => !node.path.includes(" / ")
  );
  const calcDeptSubtreeMinHire = (node: DeptPathNode): string => {
    let min = node.item ? deptHireSortKey(node.item.deptId) : "9999-12-31";
    node.children.forEach(child => {
      const childMin = calcDeptSubtreeMinHire(child);
      if (childMin < min) min = childMin;
    });
    node.minHire = min;
    return min;
  };
  rootPathNodes.forEach(node => calcDeptSubtreeMinHire(node));
  const compareDeptPathNodes = (a: DeptPathNode, b: DeptPathNode) =>
    topGroupRank(a.topGroup) - topGroupRank(b.topGroup) ||
    a.minHire.localeCompare(b.minHire) ||
    (a.item?.order ?? Number.MAX_SAFE_INTEGER) -
      (b.item?.order ?? Number.MAX_SAFE_INTEGER) ||
    a.path.localeCompare(b.path, "zh-CN");
  const flattenDeptPathNodes = (
    nodes: DeptPathNode[]
  ): VoteDeptOptionWithTop[] => {
    const result: VoteDeptOptionWithTop[] = [];
    [...nodes].sort(compareDeptPathNodes).forEach(node => {
      if (node.item) result.push(node.item);
      if (node.children.length) {
        result.push(...flattenDeptPathNodes(node.children));
      }
    });
    return result;
  };
  const sortedDeptEntries = flattenDeptPathNodes(rootPathNodes);
  applyDeptSortRules(sortedDeptEntries);
  departments.value = sortedDeptEntries;
  candidateCount.value = nextPeople.length;
  deptCount.value = sortedDeptEntries.length;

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
    const [candidatesRes, mineRes, pathMap, hireDateMap]: any[] =
      await Promise.all([
        getVoteCandidates(),
        getMyVoteTags(),
        fetchDeptTreeMapping(),
        fetchHireDateMap()
      ]);
    deptPathMap.value = pathMap instanceof Map ? pathMap : new Map();
    if (candidatesRes?.code !== 200) {
      throw new Error(candidatesRes?.msg || t("vote.loadFailed"));
    }
    if (mineRes?.code !== 200) {
      throw new Error(mineRes?.msg || t("vote.loadFailed"));
    }
    applyCandidatesData(
      candidatesRes.data || {},
      hireDateMap instanceof Map ? hireDateMap : new Map()
    );
    applyMineRecords(mineRes.data);
  } catch (error) {
    console.error("获取投票数据失败:", error);
    if (!isVoteAdmin.value && activeView.value === "admin") {
      activeView.value = "vote";
    }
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
/**
 * 应用部门内成员排序定制（config.ts 的 DEPT_PERSON_ORDER_RULES）：
 * first 名单排最前、last 名单排最后，其余保持默认入职日期排序。
 */
const applyPersonOrderRules = (
  deptName: string,
  list: VotePerson[]
): VotePerson[] => {
  const normalizedDept = normalizeEmployeeName(deptName);
  const rule = DEPT_PERSON_ORDER_RULES.find(
    item => normalizeEmployeeName(item.deptName) === normalizedDept
  );
  if (!rule) return list;

  const pickByName = (names?: string[]) => {
    const picked: VotePerson[] = [];
    (names || []).forEach(name => {
      const target = normalizeEmployeeName(name);
      list.forEach(person => {
        if (
          normalizeEmployeeName(person.name) === target &&
          !picked.includes(person)
        ) {
          picked.push(person);
        }
      });
    });
    return picked;
  };

  const firstPicked = pickByName(rule.first);
  const lastPicked = pickByName(rule.last);
  const middle = list.filter(
    person => !firstPicked.includes(person) && !lastPicked.includes(person)
  );
  return [...firstPicked, ...middle, ...lastPicked];
};

const buildDeptGroups = (
  list: VotePerson[],
  deptList: VoteDeptOptionWithTop[]
): DeptGroup[] => {
  const meta = new Map<
    string,
    { name: string; order: number; topGroup: string }
  >();
  deptList.forEach((dept, index) => {
    meta.set(dept.deptId, {
      name: dept.deptName,
      order: index,
      topGroup: dept.topGroup || OTHER_TOP_GROUP
    });
  });
  const groups = new Map<string, DeptGroup>();

  list.forEach(person => {
    const groupKey = person.deptId || UNASSIGNED_DEPT_ID;
    if (!groups.has(groupKey)) {
      const deptMeta = meta.get(groupKey);
      groups.set(groupKey, {
        key: groupKey,
        name: deptMeta?.name || person.deptName || t("vote.unassignedDept"),
        topGroup: deptMeta?.topGroup || OTHER_TOP_GROUP,
        order: deptMeta?.order ?? Number.MAX_SAFE_INTEGER,
        people: []
      });
    }
    groups.get(groupKey)!.people.push(person);
  });

  // 入职日期最早的排最前；未维护入职日期的排在最后，同日期按姓名
  const comparePerson = (a: VotePerson, b: VotePerson) => {
    const da = a.hireDate || "";
    const db = b.hireDate || "";
    if (da && db && da !== db) return da.localeCompare(db);
    if (da && !db) return -1;
    if (!da && db) return 1;
    return a.name.localeCompare(b.name, "zh-CN");
  };
  return [...groups.values()]
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, "zh-CN"))
    .map(group => ({
      ...group,
      people: applyPersonOrderRules(
        group.name,
        [...group.people].sort(comparePerson)
      )
    }));
};

const deptGroups = computed(() =>
  buildDeptGroups(people.value, departments.value)
);

watch(deptGroups, groups => {
  if (!activeDepts.value.length) return;
  const validKeys = new Set(groups.map(group => group.key));
  const next = activeDepts.value.filter(key => validKeys.has(key));
  if (next.length !== activeDepts.value.length) {
    activeDepts.value = next;
  }
});

const matchName = (name: string, term: string) => {
  if (!name || !term) return false;
  const text = name.toLowerCase();
  if (text.includes(term)) return true;
  const result = match(text, term);
  return !!(result && result.length);
};

/** 顶层分组分栏：前台（左）/ 中台（中）/ 后台（右）/ 集团管理中心 …
 *  分栏始终按全部部门生成，部门筛选 / 搜索 / 只看我已贴只过滤成员，
 *  保证筛选或搜索无结果时几个部门分栏卡片仍然展示。 */
/** 是否命中「只看我投过 / 只看我没投过 / 只看我没投满」范围 */
const matchesVoteScope = (person: VotePerson) => {
  if (onlyVoted.value) return personHasMyVote(person.key);
  if (onlyNotVoted.value) return !personHasMyVote(person.key);
  if (onlyNotFull.value) {
    return myVotesFor(person.key).length < MAX_TAGS_PER_PERSON;
  }
  return true;
};

const visibleColumns = computed(() => {
  const term = keyword.value.trim().toLowerCase();
  const selectedDepts = new Set(activeDepts.value);
  const hasDeptFilter = selectedDepts.size > 0;
  const columns: Array<{
    key: string;
    label: string;
    count: number;
    /** 该分栏内我已贴标签的人数 */
    taggedCount: number;
    groups: DeptGroup[];
  }> = [];
  deptGroups.value.forEach(group => {
    const inDeptScope = !hasDeptFilter || selectedDepts.has(group.key);
    const matchedPeople = inDeptScope
      ? group.people.filter(
          person =>
            matchesVoteScope(person) && (!term || matchName(person.name, term))
        )
      : [];
    const topGroup = group.topGroup || OTHER_TOP_GROUP;
    let column = columns.find(item => item.key === topGroup);
    if (!column) {
      column = {
        key: topGroup,
        label: topGroup,
        count: 0,
        taggedCount: 0,
        groups: []
      };
      columns.push(column);
    }
    column.count += matchedPeople.length;
    column.taggedCount += matchedPeople.filter(person =>
      personHasMyVote(person.key)
    ).length;
    if (matchedPeople.length > 0) {
      column.groups.push({ ...group, people: matchedPeople });
    }
  });
  return columns.sort((a, b) => topGroupRank(a.key) - topGroupRank(b.key));
});

/** 分栏内 / 顶部空态提示文案（区分只看我投过 / 只看我没投过 / 只看我没投满） */
const voteEmptyText = computed(() => {
  if (onlyVoted.value && myVotedPeopleCount.value === 0) {
    return t("vote.emptyMyVotes");
  }
  if (onlyNotVoted.value && myNotVotedPeopleCount.value === 0) {
    return t("vote.emptyNotVoted");
  }
  if (onlyNotFull.value && myNotFullPeopleCount.value === 0) {
    return t("vote.emptyNotFull");
  }
  return t("vote.empty");
});

/** 部门下拉「全部」选项文案 */
const allDeptOptionLabel = computed(
  () =>
    `${t("vote.allDepts")} · ${t("vote.peopleCount", {
      count: candidateCount.value
    })}`
);

/** 部门下拉选项：按前台 / 中台 / 后台等顶层分组成组展示（已过滤隐藏部门，带人数） */
const deptOptionGroups = computed(() => {
  const groups: Array<{
    label: string;
    options: Array<{ key: string; label: string }>;
  }> = [];
  departments.value.forEach(dept => {
    let group = groups.find(item => item.label === dept.topGroup);
    if (!group) {
      group = { label: dept.topGroup, options: [] };
      groups.push(group);
    }
    group.options.push({
      key: dept.deptId,
      label: `${dept.deptName || t("vote.unassignedDept")} · ${t(
        "vote.peopleCount",
        { count: dept.count }
      )}`
    });
  });
  return groups;
});
//#endregion

onMounted(() => {
  emitter.on("logout", handleForcedLogout);
  loadVoteData();
});

onBeforeUnmount(() => {
  emitter.off("logout", handleForcedLogout);
});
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

/* 头图银白高光：从左到右扫过 */
@keyframes vote-hero-sheen {
  0% {
    opacity: 0;
    transform: translateX(-150%) skewX(-16deg);
  }

  6% {
    opacity: 1;
  }

  18% {
    opacity: 1;
  }

  22%,
  100% {
    opacity: 0;
    transform: translateX(280%) skewX(-16deg);
  }
}

/* ===== 移动端适配 ===== */
@media (width <= 768px) {
  .pvote-shell {
    padding: 12px 12px 20px;
  }

  .pvote-shell .pvote-topbar {
    padding: 10px 14px;
    margin-bottom: 14px;
    border-radius: 14px;
  }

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

  .vote-page .vote-board {
    grid-template-columns: 1fr;
    grid-auto-columns: auto;
    grid-auto-flow: row;
    gap: 12px;
  }

  .vote-page .vote-board-col {
    height: auto;
    max-height: none;
    padding: 12px;
    border-radius: 14px;
  }

  .vote-page .vote-board-body {
    overflow: visible;
  }

  .vote-page .vote-board-col .vote-grid {
    grid-template-columns: 1fr;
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

/* ===== 独立项目外壳（品牌栏 / 内容 / 页脚） ===== */
.pvote-shell {
  box-sizing: border-box;
  min-height: 100vh;
  padding: 18px 24px 28px;
  background: radial-gradient(
      900px 480px at 0% -10%,
      rgb(99 102 241 / 12%) 0%,
      transparent 60%
    ),
    radial-gradient(
      760px 420px at 100% 0%,
      rgb(236 72 153 / 10%) 0%,
      transparent 55%
    ),
    #f5f6fb;
}

.pvote-topbar {
  box-sizing: border-box;
  display: flex;
  flex-wrap: wrap;
  gap: 12px 16px;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 12px 20px;
  margin: 0 0 18px;
  background: rgb(255 255 255 / 88%);
  backdrop-filter: blur(10px);
  border: 1px solid #eef0f6;
  border-radius: 16px;
  box-shadow: 0 10px 28px -22px rgb(30 41 59 / 40%);
}

.pvote-brand {
  display: inline-flex;
  gap: 10px;
  align-items: center;
}

.pvote-brand-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  font-size: 18px;
  font-weight: 800;
  color: #fff;
  background: linear-gradient(135deg, #6366f1 0%, #ec4899 100%);
  border-radius: 10px;
  box-shadow: 0 6px 14px rgb(99 102 241 / 30%);
}

.pvote-brand-text {
  display: flex;
  flex-direction: column;
  line-height: 1.1;
}

.pvote-brand-text .brand-name {
  font-size: 15px;
  font-weight: 700;
  color: #1f2937;
}

.pvote-brand-text .brand-en {
  font-size: 10px;
  font-weight: 600;
  color: #a5a9c4;
  letter-spacing: 0.22em;
}

.pvote-topbar-right {
  display: inline-flex;
  gap: 14px;
  align-items: center;
}

.pvote-welcome {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  font-size: 13px;
  color: #4b5563;
  cursor: pointer;
  outline: none;
}

.pvote-welcome b {
  font-weight: 600;
  color: #1f2937;
}

.pvote-welcome .dropdown-arrow {
  font-size: 12px;
  color: #909399;
}

.pvote-main {
  box-sizing: border-box;
  width: 100%;
}

.pvote-footer {
  margin-top: 20px;
  font-size: 12px;
  color: #a5a9c4;
  text-align: center;
}

/* 一键回到顶部 */
.pvote-backtop {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border-radius: 12px;
  box-shadow: none;
}

.pvote-backtop-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  font-size: 18px;
  color: #6366f1;
  background: #fff;
  border: 1px solid #c7d2fe;
  border-radius: 12px;
  box-shadow: 0 10px 24px -12px rgb(99 102 241 / 65%);
  transition:
    color 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease,
    transform 0.2s ease;
}

.pvote-backtop-btn:hover {
  color: #fff;
  background: #6366f1;
  border-color: #6366f1;
  transform: translateY(-2px);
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

/* 银白色高光扫光：从左到右循环扫过头图 */
.vote-hero-sheen {
  position: absolute;
  top: -30%;
  bottom: -30%;
  left: 0;
  z-index: 0;
  width: 46%;
  pointer-events: none;
  background: linear-gradient(
    100deg,
    rgb(255 255 255 / 0%) 0%,
    rgb(226 238 255 / 5%) 28%,
    rgb(255 255 255 / 14%) 44%,
    rgb(232 242 255 / 26%) 50%,
    rgb(255 255 255 / 14%) 56%,
    rgb(226 238 255 / 5%) 72%,
    rgb(255 255 255 / 0%) 100%
  );
  filter: blur(4px);
  mix-blend-mode: screen;
  animation: vote-hero-sheen 14s ease-in-out infinite;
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
  max-width: 640px;
  margin: 0;
  font-size: 13.5px;
  line-height: 1.7;
  color: rgb(255 255 255 / 86%);
  white-space: pre-line;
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
  width: 420px;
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

.vote-dept-select :deep(.el-select__selection) {
  gap: 4px;
}

.vote-dept-select :deep(.el-tag) {
  max-width: 100%;
  height: 24px;
  padding: 0 6px;
  font-size: 12px;
  font-weight: 600;
  color: #4f46e5;
  background: #eef2ff;
  border-color: #c7d2fe;
  border-radius: 6px;
}

.vote-dept-select :deep(.el-tag .el-tag__content) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vote-dept-select :deep(.el-tag .el-tag__close) {
  color: #6366f1;
}

.vote-dept-select :deep(.el-tag .el-tag__close:hover) {
  color: #fff;
  background: #6366f1;
}

.vote-dept-clear {
  display: inline-flex;
  flex: none;
  gap: 3px;
  align-items: center;
  height: 26px;
  padding: 0 8px;
  margin-left: 2px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  color: #6366f1;
  white-space: nowrap;
  cursor: pointer;
  background: #eef2ff;
  border: 1px solid #dbe3ff;
  border-radius: 8px;
  transition:
    color 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease;
}

.vote-dept-clear:hover {
  color: #4338ca;
  background: #e0e7ff;
  border-color: #c7d2fe;
}

.vote-dept-clear .el-icon {
  font-size: 13px;
}

/* ===== 部门分组 ===== */

/* ===== 顶层分栏：前台（左）/ 中台（中）/ 后台（右） ===== */
.vote-board {
  display: grid;

  /* 前台 / 中台 / 后台 / 集团管理中心 四个分栏始终一行展示，不换行 */
  grid-auto-columns: minmax(0, 1fr);
  grid-auto-flow: column;
  gap: 14px;
  align-items: start;
}

.vote-board-col {
  display: flex;
  flex-direction: column;
  min-width: 0;
  height: clamp(380px, calc(100vh - 400px), 820px);
  padding: 14px;
  background: #f8f9fc;
  border: 1px solid #eef0f6;
  border-radius: 16px;
}

.vote-board-head {
  display: flex;
  flex: none;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 10px;
  margin-bottom: 12px;
  border-bottom: 1px solid #e8ebf2;
}

/* 分栏内容区：卡片内滚动，页面不随人员数量变长 */
.vote-board-body {
  flex: 1 1 auto;
  min-height: 0;
  padding-right: 4px;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: #d6dcf0 transparent;
}

.vote-board-body::-webkit-scrollbar {
  width: 6px;
}

.vote-board-body::-webkit-scrollbar-thumb {
  background: #d6dcf0;
  border-radius: 999px;
}

.vote-board-body::-webkit-scrollbar-track {
  background: transparent;
}

.vote-board-title {
  font-size: 17px;
  font-weight: 700;
  color: #1f2937;
}

.vote-board-meta {
  display: inline-flex;
  flex: none;
  gap: 6px;
  align-items: center;
}

.vote-board-count,
.vote-board-tagged {
  padding: 2px 10px;
  font-size: 12px;
  line-height: 18px;
  white-space: nowrap;
  border-radius: 999px;
}

.vote-board-count {
  color: #6366f1;
  background: #eef2ff;
}

.vote-board-tagged {
  color: #db2777;
  background: #fdf2f8;
}

.vote-board-col .vote-dept {
  margin-bottom: 16px;
}

.vote-board-col .vote-dept:last-child {
  margin-bottom: 0;
}

.vote-board-col .vote-dept-name {
  font-size: 14px;
}

.vote-board-col .vote-dept-name::before {
  height: 14px;
}

.vote-board-col .vote-grid {
  grid-template-columns: repeat(auto-fill, minmax(158px, 1fr));
  gap: 10px;
}

.vote-board-col .vote-person {
  padding: 10px;
}

.vote-board-col .vote-person-name {
  font-size: 14px;
}

.vote-board-col .vote-tag-option {
  padding: 0 8px;
}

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

.vote-tag-option.is-active .vote-tag-dot {
  display: none;
}

.vote-tag-option-check {
  flex: none;
  font-size: 12px;
}

/* 分栏内无匹配成员提示 */
.vote-board-empty {
  padding: 28px 8px;
  font-size: 13px;
  line-height: 1.6;
  color: #b0b6c3;
  text-align: center;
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
