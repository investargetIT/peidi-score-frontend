<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref
} from "vue";
import { Location, Refresh, List } from "@element-plus/icons-vue";
import dayjs from "dayjs";
import CardList from "./components/cardList/index.vue";
import {
  getExchangeList,
  applyRedeem,
  getRecordPage,
  type getExchangeListItem,
  getUserInfoData
} from "@/api/pmApi.js";
import { message } from "@/utils/message";
import { storageLocal } from "@pureadmin/utils";
import { resolveUserSite, fetchSiteList, hasSiteId } from "@/utils/site";
import { canSwitchRedeemSite } from "@/utils/permissionSettings";
import { ElMessageBox } from "element-plus";
import { useI18n } from "vue-i18n";
import { isInRedeemTime, getRedeemTimeState } from "./utils";
import { isRedeemSoldOut } from "@/utils/redeem";

const { t } = useI18n();

const rootRef = ref<HTMLElement | null>(null);
// 移动端检测：用于响应式样式和切 tab 滚动
const isMobile = ref(false);
let mobileMediaQuery: MediaQueryList | null = null;
const handleMobileChange = (e: MediaQueryListEvent | MediaQueryList) => {
  isMobile.value = e.matches;
};

const points = ref([0, 0]);

const sourceData = ref<Record<string, getExchangeListItem[]>>({});
const activeName = ref("");
const sourceTabs = ref<any>([]);
// 只看可兑换（未售罄且在兑换时间内）
const onlyRedeemable = ref(false);

// 当前登录用户所属基地：{ id, siteName }。id 即商品 dataSource，拿不到则只展示空态
const mySite = ref<{ id: string; siteName: string } | null>(null);
// 仅积分兑换白名单人员可切换查看的基地；其余员工始终为 mySite
const canSwitchSite = canSwitchRedeemSite();
const siteList = ref<Array<{ id: string; siteName: string }>>([]);
const selectedSiteId = ref("");
const selectedSite = computed(() => {
  if (!canSwitchSite) return mySite.value;
  return (
    siteList.value.find(site => site.id === selectedSiteId.value) ||
    mySite.value
  );
});
// 下拉宽度按最长基地名自适应，尽量完整展示基地名称（移动端由媒体查询改为整行）
const siteSelectWidth = computed(() => {
  const maxLength = siteList.value.reduce(
    (max, site) => Math.max(max, site.siteName?.length || 0),
    0
  );
  return `${Math.min(Math.max(maxLength * 14 + 64, 168), 320)}px`;
});

// 首次加载 loading（骨架屏） + 兑换中的按钮 loading
const pageLoading = ref(false);
const redeemingId = ref<number | string | null>(null);
// 页面刷新 loading
const refreshLoading = ref(false);

// 顶部卡片内的基地选择条：加载完成且已确定所属基地后才展示
const showSiteBar = computed(
  () =>
    !pageLoading.value &&
    !!mySite.value &&
    !!(selectedSite.value?.siteName || canSwitchSite)
);

//#region 我的兑换记录
// 复用现有积分记录分页接口 /ui/point/record/page：
// pointTypeId=97 为兑换记录，userId 过滤只看当前登录用户；无需后端改动
const recordDialogVisible = ref(false);
const recordLoading = ref(false);
const recordList = ref<any[]>([]);
const recordPagination = reactive({
  pageNo: 1,
  pageSize: 10,
  total: 0
});
const fetchMyRecords = () => {
  const userId = (storageLocal().getItem("dataSource") as any)?.id;
  if (!userId) {
    message(t("redeem.userNotFound"), { type: "error" });
    return;
  }
  recordLoading.value = true;
  const searchArr: any[] = [
    {
      searchName: "pointTypeId",
      searchType: "equals",
      searchValue: '"97"'
    },
    {
      searchName: "userId",
      searchType: "equals",
      searchValue: userId
    }
  ];
  const params: any = {
    pageNo: recordPagination.pageNo,
    pageSize: recordPagination.pageSize,
    searchStr: JSON.stringify(searchArr),
    sortStr: JSON.stringify([{ sortName: "createdAt", sortType: "desc" }])
  };
  // 与兑换商品一致，限定在当前基地内（拿不到基地时不传，靠 userId 限定本人）
  if (mySite.value?.id) params.dataSource = mySite.value.id;
  getRecordPage(params)
    .then((res: any) => {
      if (res.code === 200) {
        recordList.value = res.data?.records || [];
        recordPagination.total = res.data?.total || 0;
      } else {
        message(res.msg || t("redeem.fetchRecordsFailed"), { type: "error" });
      }
    })
    .catch((err: any) => {
      message(err.message || t("redeem.fetchRecordsFailed"), { type: "error" });
    })
    .finally(() => {
      recordLoading.value = false;
    });
};
const openMyRecords = () => {
  recordDialogVisible.value = true;
  recordPagination.pageNo = 1;
  recordList.value = [];
  recordPagination.total = 0;
  fetchMyRecords();
};
const handleRecordSizeChange = () => {
  recordPagination.pageNo = 1;
  fetchMyRecords();
};
//#endregion

//#region 每人限兑校验（前端预判：根据本人兑换记录统计，最终以后端 apply 为准）
const myRedeemRecords = ref<any[]>([]);
// 审核驳回（redeemReview=2）不占用限兑次数
const isRejectedRecord = (record: any) => Number(record?.redeemReview) === 2;
const recordMatchesItem = (record: any, item: getExchangeListItem) => {
  // 优先用记录里能关联到商品/规则的 id 字段
  const recordRuleId =
    record?.ruleId ??
    record?.pointRuleId ??
    record?.point_rule_id ??
    record?.rule_id ??
    record?.redeemId;
  if (recordRuleId != null && item?.ruleId != null) {
    return String(recordRuleId) === String(item.ruleId);
  }
  // 兜底：记录备注（兑换物品名称）包含商品标题
  const remark = String(record?.remark ?? "").trim();
  const title = String(item?.title ?? "").trim();
  return !!remark && !!title && remark.includes(title);
};
const redeemedCountOf = (item: getExchangeListItem) => {
  if (!item) return 0;
  return myRedeemRecords.value.filter(
    record => !isRejectedRecord(record) && recordMatchesItem(record, item)
  ).length;
};
const isLimitReached = (item: getExchangeListItem) => {
  const limit = Number(item?.maxRedeemCount);
  // 仅正数表示限兑次数；null / -1 等不限
  if (item?.maxRedeemCount == null || Number.isNaN(limit) || limit <= 0) {
    return false;
  }
  return redeemedCountOf(item) >= limit;
};
// 拉取本人全部兑换记录（分页循环，静默失败不影响页面主流程）
const loadMyRedeemRecords = async () => {
  const userId = (storageLocal().getItem("dataSource") as any)?.id;
  if (!userId) {
    myRedeemRecords.value = [];
    return;
  }
  const searchArr: any[] = [
    {
      searchName: "pointTypeId",
      searchType: "equals",
      searchValue: '"97"'
    },
    {
      searchName: "userId",
      searchType: "equals",
      searchValue: userId
    }
  ];
  const records: any[] = [];
  try {
    let pageNo = 1;
    let pages = 1;
    do {
      const params: any = {
        pageNo,
        pageSize: 100,
        searchStr: JSON.stringify(searchArr),
        sortStr: JSON.stringify([{ sortName: "createdAt", sortType: "desc" }])
      };
      if (mySite.value?.id) params.dataSource = mySite.value.id;
      const res: any = await getRecordPage(params);
      if (res?.code !== 200) break;
      records.push(...(res.data?.records || []));
      pages = Number(res.data?.pages) || 1;
      pageNo += 1;
    } while (pageNo <= pages && pageNo <= 100);
  } catch {
    // 记录接口异常时不拦截兑换，最终以后端 apply 校验为准
  }
  myRedeemRecords.value = records;
};
//#endregion

// 计算属性 -根据activeName获取对应的source
const source = computed(() => {
  const list = sourceData.value[activeName.value] || [];
  if (!onlyRedeemable.value) return list;
  return list.filter(item => !isRedeemSoldOut(item) && isInRedeemTime(item));
});

// 移动端切换分类后：滚动回分类栏顶部，让新列表从头展示，避免停留在上一分类的滚动位置
const handleClick = () => {
  if (!isMobile.value) return;
  nextTick(() => {
    const root = rootRef.value;
    const tabsEl = root?.querySelector<HTMLElement>(
      ".peidi-el-tabs-modern-tabs"
    );
    if (!root || !tabsEl) return;
    const scroller = root.closest<HTMLElement>(".el-scrollbar__wrap");
    if (scroller) {
      const offset =
        tabsEl.getBoundingClientRect().top -
        scroller.getBoundingClientRect().top;
      scroller.scrollTo({
        top: Math.max(scroller.scrollTop + offset - 8, 0),
        behavior: "smooth"
      });
      return;
    }
    const top = tabsEl.getBoundingClientRect().top + window.scrollY - 8;
    window.scrollTo({ top: Math.max(top, 0), behavior: "smooth" });
  });
};

// 接口 imageUrl 为带签名的临时地址（有效期 1 小时），页面停留较长时每 50 分钟自动重新拉取
const IMAGE_URL_REFRESH_INTERVAL = 50 * 60 * 1000;
let goodsRefreshTimer: ReturnType<typeof setInterval> | null = null;
let lastGoodsFetchAt = 0;
const silentRefreshGoods = () => {
  if (document.visibilityState === "visible") fetchExchangeList();
};
const handleGoodsVisibilityChange = () => {
  if (document.visibilityState !== "visible") return;
  if (Date.now() - lastGoodsFetchAt >= IMAGE_URL_REFRESH_INTERVAL) {
    fetchExchangeList();
  }
};

//#region 请求逻辑
// 获取兑换列表（分页接口）：按页拉全量后按类目分组
// 接口文档建议 pageSize 控制在 100 以内，因此循环翻页而不是一次传超大 pageSize
const GOODS_PAGE_SIZE = 100;
// 获取兑换列表（分页接口，这里一次取全量后按类目分组）
const fetchExchangeList = async () => {
  const siteId = selectedSite.value?.id || "";
  // 没有归属基地时不请求全量，避免把别的基地商品展示给用户
  if (!siteId) {
    sourceData.value = {};
    sourceTabs.value = [];
    activeName.value = "";
    return;
  }
  lastGoodsFetchAt = Date.now();
  try {
    const records: getExchangeListItem[] = [];
    let pageNo = 1;
    let pages = 1;
    do {
      const res: any = await getExchangeList({
        pageNo,
        pageSize: GOODS_PAGE_SIZE,
        dataSource: siteId
      });
      if (res.code !== 200) {
        message(res.msg || t("redeem.redeemListFailed"), { type: "error" });
        return;
      }
      records.push(...(res.data?.records || []));
      pages = Number(res.data?.pages) || 1;
      pageNo += 1;
    } while (pageNo <= pages);

    // 再按基地严格过滤一遍：服务端已按 dataSource 过滤，这里兜底，防止参数失效时串基地
    // 接口 dataSource 可能是 "3,5" 多基地，需按逗号拆分后匹配
    const filteredData = records.filter(item =>
      hasSiteId(item.dataSource, siteId)
    );

    // 遍历数据，根据category分类
    const temp: Record<string, getExchangeListItem[]> = {};
    // 往最前面添加一个所有分类
    temp["所有"] = filteredData;
    filteredData.forEach((item: getExchangeListItem) => {
      if (!temp[item.category]) {
        temp[item.category] = [];
      }
      temp[item.category].push(item);
    });
    sourceData.value = temp;

    // 设置 tab；刷新时保留当前分类，只有当前分类不存在时才回到第一个
    const categories = Object.keys(temp);
    if (categories.length > 0) {
      sourceTabs.value = categories;
      if (!activeName.value || !categories.includes(activeName.value)) {
        activeName.value = categories[0];
      }
    }
    // 商品设置了每人限兑次数时，拉取本人兑换记录计算是否已达上限
    if (filteredData.some(item => Number(item.maxRedeemCount) > 0)) {
      await loadMyRedeemRecords();
    } else {
      myRedeemRecords.value = [];
    }
  } catch (err: any) {
    message(err.message || t("redeem.redeemListFailed"), { type: "error" });
  }
};
// 获取用户信息
const fetchUserInfo = () => {
  return getUserInfoData({
    userId: (storageLocal().getItem("dataSource") as any)?.id || ""
  })
    .then((res: any) => {
      if (res.code === 200) {
        // console.log("用户信息", res.data);
        points.value = [res.data.lifeTimePoints, res.data.redeemablePoints];
      } else {
        message(res.msg || t("redeem.getUserInfoFailed"), { type: "error" });
      }
    })
    .catch((err: any) => {
      message(err.message || t("redeem.getUserInfoFailed"), { type: "error" });
    });
};
// 兑换扣积分：走 /ui/point/redeem/apply，后端会校验商品上下架/兑换时间/积分是否充足
const applyRedeemPoints = async (redeemId: number | string) => {
  const userId = (storageLocal().getItem("dataSource") as any)?.id;
  if (!userId) {
    message(t("redeem.userNotFound"), { type: "error" });
    return;
  }
  redeemingId.value = redeemId;
  try {
    const res: any = await applyRedeem({
      userIds: [userId],
      redeemId,
      updateUserId: userId
    });
    if (res.code === 200) {
      message(t("redeem.redeemSuccess"), { type: "success" });
      // 兑换成功后刷新用户积分与列表
      await Promise.all([fetchUserInfo(), fetchExchangeList()]);
    } else {
      message(res.msg || t("redeem.redeemFailed"), { type: "error" });
    }
  } catch (err: any) {
    message(err.message || t("redeem.redeemFailed"), { type: "error" });
  } finally {
    redeemingId.value = null;
  }
};
//#endregion

// 兑换商品
const handleRedeem = (item: getExchangeListItem) => {
  // 基地 3 管理员可以切换查看其他基地商品，但只能兑换自己所属基地的商品
  if (!hasSiteId(item.dataSource, mySite.value?.id)) {
    message(t("redeem.crossSiteNotAllowed"), { type: "error" });
    return;
  }
  // 已达每人限兑上限
  if (isLimitReached(item)) {
    message(t("redeem.limitReachedTip"), { type: "error" });
    return;
  }
  // 已售罄
  if (isRedeemSoldOut(item)) {
    message(t("redeem.soldOut"), { type: "error" });
    return;
  }
  // 列表不按时间过滤，未开始/已结束需前端拦截（后端 apply 也会再次校验）
  if (!isInRedeemTime(item)) {
    message(
      getRedeemTimeState(item) === "before"
        ? t("redeem.notStarted")
        : t("redeem.redeemEnded"),
      { type: "error" }
    );
    return;
  }
  // 积分预检，最终以后端 apply 为准
  const cost = Math.abs(Number(item.pointsChange) || 0);
  if (points.value[1] < cost) {
    message(t("redeem.pointsNotEnough"), { type: "error" });
    return;
  }

  ElMessageBox.confirm(
    `【${item.title} - ${cost} ${t("redeem.points")}】${t("redeem.confirmRedeemTip")}`,
    t("redeem.confirmRedeem"),
    {
      confirmButtonText: t("redeem.confirmRedeem"),
      cancelButtonText: t("redeem.cancel"),
      type: "warning"
    }
  )
    .then(() => {
      applyRedeemPoints(item.id);
    })
    .catch(() => {
      // 用户取消
    });
};

// 全量刷新当前页面数据：重新解析基地/基地枚举/个人积分/兑换商品，
// 兑换临近开始或结束时员工可直接点刷新，无需整页刷新浏览器
const refreshPage = async () => {
  if (refreshLoading.value || pageLoading.value) return;
  refreshLoading.value = true;
  try {
    const ownSite = await resolveUserSite();
    mySite.value = ownSite;
    if (canSwitchSite) {
      siteList.value = await fetchSiteList();
      const stillExists = siteList.value.some(
        site => site.id === selectedSiteId.value
      );
      if (!stillExists) selectedSiteId.value = ownSite?.id || "";
    } else {
      selectedSiteId.value = ownSite?.id || "";
    }
    if (!ownSite) {
      message(t("redeem.siteNotFound"), { type: "warning" });
    }
    await Promise.all([fetchUserInfo(), fetchExchangeList()]);
  } finally {
    refreshLoading.value = false;
  }
};

onMounted(async () => {
  mobileMediaQuery = window.matchMedia("(max-width: 768px)");
  isMobile.value = mobileMediaQuery.matches;
  mobileMediaQuery.addEventListener("change", handleMobileChange);
  pageLoading.value = true;
  try {
    // 先定位当前用户所属基地，再按基地拉取可兑换商品
    mySite.value = await resolveUserSite();
    selectedSiteId.value = mySite.value?.id || "";
    if (canSwitchSite) {
      siteList.value = await fetchSiteList();
    }
    if (!mySite.value) {
      message(t("redeem.siteNotFound"), { type: "warning" });
    }
    await Promise.all([fetchUserInfo(), fetchExchangeList()]);
  } finally {
    pageLoading.value = false;
  }
  // 图片签名 1 小时过期：每 50 分钟自动重新拉取商品列表（图片地址随之刷新）
  goodsRefreshTimer = setInterval(
    silentRefreshGoods,
    IMAGE_URL_REFRESH_INTERVAL
  );
  document.addEventListener("visibilitychange", handleGoodsVisibilityChange);
});

onBeforeUnmount(() => {
  if (goodsRefreshTimer) clearInterval(goodsRefreshTimer);
  document.removeEventListener("visibilitychange", handleGoodsVisibilityChange);
  mobileMediaQuery?.removeEventListener("change", handleMobileChange);
});
</script>

<template>
  <div ref="rootRef" :class="{ 'is-mobile': isMobile }">
    <!-- 顶部卡片：积分兑换 + 基地选择 -->
    <div class="redeem-top-card">
      <div class="redeem-header">
        <div class="redeem-header-main">
          <h2 class="redeem-title">{{ t("redeem.redeemTitle") }}</h2>
          <div class="redeem-points">
            <span class="peidi-redeem-title">{{
              t("redeem.longTermPoints")
            }}</span>
            <span class="peidi-redeem-points">{{ points[0] }}</span>
            <span class="peidi-redeem-title redeem-points-gap">{{
              t("redeem.exchangeablePoints")
            }}</span>
            <span class="peidi-redeem-points">{{ points[1] }}</span>
          </div>
        </div>
        <div class="redeem-header-actions">
          <label class="only-redeemable">
            <el-switch v-model="onlyRedeemable" size="small" />
            <span>{{ t("redeem.onlyRedeemable") }}</span>
          </label>
          <span class="header-divider" aria-hidden="true" />
          <el-button
            class="redeem-refresh-btn"
            :icon="Refresh"
            :loading="refreshLoading"
            round
            @click="refreshPage"
          >
            {{ t("redeem.refresh") }}
          </el-button>
          <el-button
            class="redeem-records-btn"
            type="primary"
            color="#000"
            :icon="List"
            round
            @click="openMyRecords"
          >
            {{ t("redeem.myRecords") }}
          </el-button>
        </div>
      </div>

      <!-- 当前基地：普通账号固定所属基地，基地 3 管理员可切换 -->
      <div v-if="showSiteBar" class="my-site-bar">
        <span class="my-site-icon">
          <el-icon><Location /></el-icon>
        </span>
        <span class="my-site-label">{{
          canSwitchSite ? t("redeem.switchSite") : t("redeem.mySite")
        }}</span>
        <el-select
          v-if="canSwitchSite"
          v-model="selectedSiteId"
          class="my-site-select"
          :style="{ '--site-select-width': siteSelectWidth }"
          :placeholder="t('redeem.switchSite')"
          @change="fetchExchangeList"
        >
          <el-option
            v-for="site in siteList"
            :key="site.id"
            :label="site.siteName"
            :value="site.id"
          />
        </el-select>
        <el-tag
          v-else-if="selectedSite?.siteName"
          effect="plain"
          round
          class="my-site-tag"
        >
          {{ selectedSite.siteName }}
        </el-tag>
      </div>
    </div>

    <!-- 首次加载：骨架屏（不使用整页遮罩） -->
    <el-skeleton v-if="pageLoading" animated class="goods-skeleton">
      <template #template>
        <div class="skeleton-grid">
          <div v-for="n in 8" :key="n" class="skeleton-card">
            <el-skeleton-item variant="image" class="skeleton-img" />
            <el-skeleton-item variant="h3" class="skeleton-title" />
            <el-skeleton-item variant="text" class="skeleton-text" />
          </div>
        </div>
      </template>
    </el-skeleton>

    <!-- 拿不到所属基地：不展示任何基地的商品，给出明确提示 -->
    <el-empty
      v-else-if="!mySite"
      :description="t('redeem.siteNotFound')"
      class="site-empty"
    />

    <template v-else>
      <el-tabs
        v-model="activeName"
        type="card"
        @tab-click="handleClick"
        class="peidi-el-tabs-modern-tabs"
      >
        <el-tab-pane
          v-if="sourceTabs.length > 0"
          v-for="category in sourceTabs"
          :label="category"
          :name="category"
        >
          <CardList
            :source="source"
            :redeemablePoints="points[1]"
            :redeemableSiteId="mySite?.id || ''"
            :handleRedeem="handleRedeem"
            :isLimitReached="isLimitReached"
            :redeemingId="redeemingId"
          />
        </el-tab-pane>
      </el-tabs>

      <el-empty
        v-if="sourceTabs.length === 0"
        :description="t('redeem.noGoodsForSite')"
      />
    </template>

    <!-- 我的兑换记录 -->
    <el-dialog
      v-model="recordDialogVisible"
      :title="t('redeem.myRecords')"
      width="min(92vw, 900px)"
      destroy-on-close
    >
      <el-table
        v-loading="recordLoading"
        :data="recordList"
        class="record-table"
      >
        <template #empty>
          <div class="record-empty">{{ t("redeem.recordEmpty") }}</div>
        </template>
        <el-table-column :label="t('redeem.exchangeTime')" width="170">
          <template #default="scope">
            {{
              scope.row.createdAt
                ? dayjs(scope.row.createdAt).format("YYYY-MM-DD HH:mm:ss")
                : "-"
            }}
          </template>
        </el-table-column>
        <el-table-column prop="remark" :label="t('redeem.itemName')" />
        <el-table-column :label="t('redeem.pointsCost')" width="120">
          <template #default="scope">
            {{ Math.abs(Number(scope.row.pointsChange) || 0) }}
          </template>
        </el-table-column>
        <el-table-column
          :label="t('redeem.recordStatus')"
          width="110"
          align="center"
        >
          <template #default="scope">
            <el-tag
              :type="scope.row.redeemReview ? 'success' : 'warning'"
              effect="plain"
              round
            >
              {{
                scope.row.redeemReview
                  ? t("redeem.recordApproved")
                  : t("redeem.recordPending")
              }}
            </el-tag>
          </template>
        </el-table-column>
      </el-table>
      <div class="record-pagination">
        <el-pagination
          v-model:current-page="recordPagination.pageNo"
          v-model:page-size="recordPagination.pageSize"
          :page-sizes="[10, 20, 50]"
          :total="recordPagination.total"
          background
          layout="total, sizes, prev, pager, next"
          @current-change="fetchMyRecords"
          @size-change="handleRecordSizeChange"
        />
      </div>
    </el-dialog>
  </div>
</template>

<style lang="scss" scoped>
.redeem-top-card {
  padding: 20px 24px;
  margin-bottom: 24px;
  background: #fff;
  border: 1px solid #f0f2f7;
  border-radius: 16px;
  box-shadow: 0 2px 8px 0 #e5e6eb;
}

.redeem-header {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 16px;
  align-items: flex-end;
  justify-content: space-between;
}

.redeem-header:not(:last-child) {
  margin-bottom: 14px;
}

/* 标题 + 积分：桌面端同一行，移动端上下分行 */
.redeem-header-main {
  display: flex;
  align-items: flex-end;
  justify-content: flex-start;
}

.redeem-title {
  margin-right: 24px;
  font-size: 24px;
  font-weight: 700;
  line-height: 32px;
  white-space: nowrap;
}

.redeem-points {
  width: 480px;
}

/* 当前基地 / 基地切换 */
.my-site-bar {
  display: inline-flex;
  gap: 10px;
  align-items: center;
  padding: 5px 8px 5px 12px;
  background: #fff;
  border: 1px solid #ebeef5;
  border-radius: 999px;
  box-shadow: 0 2px 8px rgb(0 0 0 / 4%);
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease;
}

.my-site-bar:hover {
  border-color: #c7d2fe;
  box-shadow: 0 4px 14px rgb(37 99 235 / 10%);
}

.my-site-icon {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  font-size: 14px;
  color: #2563eb;
  background: #eff6ff;
  border-radius: 50%;
}

.my-site-label {
  flex: none;
  font-size: 13px;
  font-weight: 500;
  color: #606266;
  white-space: nowrap;
}

.my-site-select {
  width: var(--site-select-width, 168px);
  min-width: 168px;
  max-width: 100%;
}

.my-site-select :deep(.el-select__wrapper) {
  min-height: 30px;
  padding: 0 10px;
  font-weight: 600;
  color: #0a0a0a;
  background: transparent;
  border-radius: 999px;
  box-shadow: none;
  transition: background 0.2s ease;
}

.my-site-select :deep(.el-select__wrapper:hover) {
  background: #f5f7fa;
}

.my-site-select :deep(.el-select__wrapper.is-focused) {
  background: #eff6ff;
  box-shadow: 0 0 0 1px #bfdbfe inset;
}

.my-site-select :deep(.el-select__placeholder) {
  font-weight: 600;
  color: #0a0a0a;
}

.my-site-tag {
  font-weight: 600;
  color: #0a0a0a;
  background: #f2f3f5;
  border-color: transparent;
}

.site-empty {
  padding: 40px 0;
}

.only-redeemable {
  display: inline-flex;
  gap: 8px;
  align-items: center;
  height: 36px;
  padding: 0 14px;
  font-size: 13px;
  font-weight: 500;
  color: #334155;
  white-space: nowrap;
  cursor: pointer;
  user-select: none;
  background: #fff;
  border: 1px solid #e2e8f0;
  border-radius: 999px;
  transition:
    background-color 0.2s,
    border-color 0.2s;
}

.only-redeemable:hover {
  background: #f8fafc;
  border-color: #cbd5e1;
}

.redeem-header-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
}

.redeem-header-actions :deep(.el-button) {
  height: 36px;
  padding: 0 16px;
  font-size: 13px;
  font-weight: 500;
  border-radius: 999px;
}

.header-divider {
  width: 1px;
  height: 20px;
  background: #e2e8f0;
}

.redeem-refresh-btn {
  font-weight: 500;
}

.peidi-redeem-title {
  font-size: 14px;
  font-weight: 500;
  color: #0a0a0a;
}

.peidi-redeem-points {
  margin-left: 8px;
  font-size: 16px;
  font-weight: 700;
  color: #0a0a0a;
}

.redeem-points-gap {
  margin-left: 16px;
}

/* 首次加载骨架屏 */
.goods-skeleton {
  width: 100%;
}

.skeleton-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 16px;
}

.skeleton-card {
  padding: 12px;
  background: #fff;
  border: 1px solid #f0f0f0;
  border-radius: 12px;
}

.skeleton-img {
  width: 100%;
  height: 180px;
  border-radius: 8px;
}

.skeleton-title {
  width: 80%;
  height: 18px;
  margin-top: 12px;
  border-radius: 4px;
}

.skeleton-text {
  width: 40%;
  height: 14px;
  margin-top: 10px;
  border-radius: 4px;
}

/* 我的兑换记录弹窗 */
.record-table {
  width: 100%;
  font-size: 14px;
}

.record-empty {
  padding: 40px 0;
  font-size: 15px;
  color: #909399;
  text-align: center;
}

.record-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

/* 顶部卡片：积分兑换 + 基地选择 */

/* ===== 移动端适配（.is-mobile 由 matchMedia 768px 挂到根节点；
   放在基础规则之后且特异性更高，保证覆盖基础样式） ===== */
.is-mobile {
  .redeem-top-card {
    padding: 14px 12px;
    margin-bottom: 14px;
    border-radius: 12px;
  }

  .redeem-header {
    gap: 10px;
  }

  .redeem-header:not(:last-child) {
    margin-bottom: 10px;
  }

  .redeem-header-main {
    flex-direction: column;
    gap: 4px;
    align-items: flex-start;
    width: 100%;
  }

  .redeem-title {
    margin-right: 0;
    font-size: 22px;
    line-height: 1.3;
  }

  .redeem-points {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    width: 100%;
  }

  .peidi-redeem-title {
    font-size: 13px;
  }

  .peidi-redeem-points {
    margin-left: 6px;
    font-size: 15px;
  }

  .redeem-points-gap {
    margin-left: 14px;
  }

  .redeem-header-actions {
    gap: 8px;
    width: 100%;
  }

  .redeem-header-actions :deep(.el-button) {
    height: 34px;
    padding: 0 14px;
  }

  .redeem-header-actions :deep(.el-button + .el-button) {
    margin-left: 0;
  }

  .only-redeemable {
    flex: 1 1 auto;
    min-width: 0;
    height: 34px;
    padding: 0 12px;
  }

  .redeem-refresh-btn {
    flex: 0 0 auto;
  }

  /* 「我的兑换记录」独占一行、通栏，避免换行后左右错位 */
  .redeem-records-btn {
    flex: 1 1 100%;
    margin-left: 0;
  }

  .header-divider {
    display: none;
  }

  .my-site-bar {
    gap: 8px;
    width: 100%;
    padding: 6px 10px;
    border-radius: 14px;
  }

  .my-site-select {
    flex: 1;
    width: auto;
    min-width: 0;
  }

  .my-site-select :deep(.el-select__wrapper) {
    min-height: 28px;
  }

  .skeleton-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }

  .skeleton-card {
    padding: 6px;
  }

  .skeleton-img {
    height: auto;
    aspect-ratio: 1 / 1;
  }

  .skeleton-title {
    height: 14px;
    margin-top: 8px;
  }

  .skeleton-text {
    height: 12px;
    margin-top: 6px;
  }

  :deep(.peidi-el-tabs-modern-tabs .el-tabs__content) {
    padding: 12px !important;
  }
}
</style>
