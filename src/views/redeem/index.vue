<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import type { TabsPaneContext } from "element-plus";
import CardList from "./components/cardList/index.vue";
import {
  getExchangeList,
  applyRedeem,
  type getExchangeListItem,
  getUserInfoData
} from "@/api/pmApi.js";
import { message } from "@/utils/message";
import { storageLocal } from "@pureadmin/utils";
import { resolveUserSite } from "@/utils/site";
import { ElMessageBox } from "element-plus";
import { useI18n } from "vue-i18n";
import { isInRedeemTime, getRedeemTimeState } from "./utils";

const { t } = useI18n();

const points = ref([0, 0]);

const sourceData = ref<Record<string, getExchangeListItem[]>>({});
const activeName = ref("");
const sourceTabs = ref<any>([]);
// 只看可兑换（未售罄且在兑换时间内）
const onlyRedeemable = ref(false);

// 当前登录用户所属基地：{ id, siteName }。id 即商品 dataSource，拿不到则只展示空态
const mySite = ref<{ id: string; siteName: string } | null>(null);

// 首次加载 loading（骨架屏） + 兑换中的按钮 loading
const pageLoading = ref(false);
const redeemingId = ref<number | string | null>(null);

// 计算属性 -根据activeName获取对应的source
const source = computed(() => {
  const list = sourceData.value[activeName.value] || [];
  if (!onlyRedeemable.value) return list;
  return list.filter(item => !item.soldOut && isInRedeemTime(item));
});

const handleClick = (tab: TabsPaneContext, event: Event) => {
  // console.log(tab, event, tab.props.name);
};

//#region 请求逻辑
// 获取兑换列表（分页接口，这里一次取全量后按类目分组）
const fetchExchangeList = () => {
  const siteId = mySite.value?.id || "";
  // 没有归属基地时不请求全量，避免把别的基地商品展示给用户
  if (!siteId) {
    sourceData.value = {};
    sourceTabs.value = [];
    activeName.value = "";
    return Promise.resolve();
  }
  return getExchangeList({
    pageNo: 1,
    pageSize: 9999,
    dataSource: siteId
  })
    .then((res: any) => {
      if (res.code === 200) {
        const records: getExchangeListItem[] = res.data?.records || [];
        // 再按基地严格过滤一遍：服务端已按 dataSource 过滤，这里兜底，防止参数失效时串基地
        const filteredData = records.filter(
          item => String(item.dataSource) === siteId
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

        // console.log("分类后的兑换列表", sourceData);
      } else {
        message(res.msg || t("redeem.redeemListFailed"), { type: "error" });
      }
    })
    .catch((err: any) => {
      message(err.message || t("redeem.redeemListFailed"), { type: "error" });
    });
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
  // 已售罄
  if (item.soldOut) {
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

onMounted(async () => {
  pageLoading.value = true;
  try {
    // 先定位当前用户所属基地，再按基地拉取可兑换商品
    mySite.value = await resolveUserSite();
    if (!mySite.value) {
      message(t("redeem.siteNotFound"), { type: "warning" });
    }
    await Promise.all([fetchUserInfo(), fetchExchangeList()]);
  } finally {
    pageLoading.value = false;
  }
});
</script>

<template>
  <div>
    <div class="mb-[24px] flex flex-wrap justify-between items-end gap-y-[8px]">
      <div class="flex justify-start items-end">
        <h2 class="text-2xl font-bold mr-[24px]">
          {{ t("redeem.redeemTitle") }}
        </h2>
        <span class="w-[480px]">
          <span class="peidi-redeem-title">{{
            t("redeem.longTermPoints")
          }}</span>
          <span class="peidi-redeem-points mr-[16px]">{{ points[0] }}</span>
          <span class="peidi-redeem-title">{{
            t("redeem.exchangeablePoints")
          }}</span>
          <span class="peidi-redeem-points">{{ points[1] }}</span>
        </span>
      </div>
      <label class="only-redeemable">
        <el-switch v-model="onlyRedeemable" />
        <span>{{ t("redeem.onlyRedeemable") }}</span>
      </label>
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
      <!-- 当前所属基地：只展示该基地可兑换的商品 -->
      <div v-if="mySite.siteName" class="my-site-bar">
        <span class="my-site-label">{{ t("redeem.mySite") }}</span>
        <el-tag effect="plain" round>{{ mySite.siteName }}</el-tag>
      </div>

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
            :handleRedeem="handleRedeem"
            :redeemingId="redeemingId"
          />
        </el-tab-pane>
      </el-tabs>

      <el-empty
        v-if="sourceTabs.length === 0"
        :description="t('redeem.noGoodsForSite')"
      />
    </template>
  </div>
</template>

<style lang="scss" scoped>
@media (width <= 768px) {
  .skeleton-grid {
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: 10px;
  }

  .skeleton-img {
    height: 130px;
  }
}

/* 当前所属基地提示条 */
.my-site-bar {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 12px;
}

.my-site-label {
  font-size: 14px;
  font-weight: 500;
  color: #0a0a0a;
}

.site-empty {
  padding: 40px 0;
}

.only-redeemable {
  display: inline-flex;
  gap: 8px;
  align-items: center;
  font-size: 14px;
  color: #0a0a0a;
  cursor: pointer;
  user-select: none;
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
</style>
