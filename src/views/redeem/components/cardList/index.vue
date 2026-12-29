<script setup lang="ts">
import { type getExchangeListItem } from "@/api/pmApi";
import { useI18n } from "vue-i18n";
import dayjs from "dayjs";
import {
  type ComponentPublicInstance,
  nextTick,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  watch
} from "vue";
import { hasRedeemTime, isInRedeemTime, getRedeemTimeState } from "../../utils";
import { hasSiteId } from "@/utils/site";
import { isRedeemSoldOut } from "@/utils/redeem";
import { ZoomIn } from "@element-plus/icons-vue";

const { t } = useI18n();

// 移动端检测：<768px 时切换为两列紧凑卡片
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

const IMAGE_BASE_URL =
  "https://api.peidigroup.cn/ui/common/download?objectName=";

const props = defineProps({
  source: {
    type: Array<getExchangeListItem>,
    required: true
  },
  redeemablePoints: {
    type: Number,
    required: true
  },
  handleRedeem: {
    type: Function,
    required: true
  },
  // 正在兑换中的商品 id（用于按钮 loading）
  redeemingId: {
    type: [Number, String],
    default: null
  },
  // 当前登录账号所属基地 id：只能兑换该基地商品（基地 3 管理员切换查看其他基地时也受限）
  redeemableSiteId: {
    type: String,
    default: ""
  },
  // 是否已达到每人限兑次数（由兑换页根据本人兑换记录计算）
  isLimitReached: {
    type: Function,
    default: () => false
  }
});

// 构建图片 URL
// 后端列表接口可能直接返回带签名参数的完整地址（http/https 开头），此时原样使用，避免二次拼接/编码
const getImageUrl = (imagePath: string) => {
  if (!imagePath) return "";
  if (/^https?:\/\//i.test(imagePath)) return imagePath;
  // 对 objectName 路径进行 URL 编码
  const encodedPath = encodeURIComponent(imagePath);
  return `${IMAGE_BASE_URL}${encodedPath}`;
};

// 所需积分：文档约定为正数，兼容旧数据统一取绝对值
const pointsOf = (item: getExchangeListItem) =>
  Math.abs(Number(item.pointsChange) || 0);

// 时间展示：字段为空表示不限
const timeText = (time?: string) =>
  time ? dayjs(time).format("YYYY-MM-DD HH:mm") : t("redeem.unlimited");

// 是否跨基地商品：跨基地只能查看，不能兑换（dataSource 支持 "3,5" 多基地）
const isCrossSite = (item: getExchangeListItem) =>
  !!props.redeemableSiteId &&
  !hasSiteId(item.dataSource, props.redeemableSiteId);

// 是否可兑换：非跨基地、未达限兑、未售罄、在兑换时间内且积分足够
const canRedeem = (item: getExchangeListItem) =>
  !isCrossSite(item) &&
  !props.isLimitReached(item) &&
  !isRedeemSoldOut(item) &&
  isInRedeemTime(item) &&
  props.redeemablePoints >= pointsOf(item);

// 状态是否允许兑换（未售罄且在兑换时间内，不考虑积分）
const isStatusOk = (item: getExchangeListItem) =>
  !isRedeemSoldOut(item) && isInRedeemTime(item);

// 积分是否不足 / 还差多少分
const pointsInsufficient = (item: getExchangeListItem) =>
  props.redeemablePoints < pointsOf(item);
const pointsShort = (item: getExchangeListItem) =>
  Math.max(pointsOf(item) - props.redeemablePoints, 0);

// 库存展示：cnt 为 null/负数=不限，0/售罄标记=已售罄
const stockText = (item: getExchangeListItem) => {
  if (isRedeemSoldOut(item)) return t("redeem.soldOut");
  const v = item.cnt;
  if (v == null || Number(v) < 0) return t("redeem.unlimited");
  return String(v);
};

// 状态标签文案/类型：售罄优先，其次未开始/已结束/兑换中
const statusText = (item: getExchangeListItem) => {
  if (isRedeemSoldOut(item)) return t("redeem.soldOut");
  const state = getRedeemTimeState(item);
  if (state === "before") return t("redeem.notStarted");
  if (state === "after") return t("redeem.redeemEnded");
  return t("redeem.redeeming");
};

const statusTagType = (item: getExchangeListItem) => {
  if (isRedeemSoldOut(item)) return "danger";
  return getRedeemTimeState(item) === "in" ? "success" : "info";
};

// 图片上叠加的「告罄 / 已达限兑上限 / 未开始 / 已结束」蒙层文案（空则不显示）
const coverMaskText = (item: getExchangeListItem) => {
  if (isRedeemSoldOut(item)) return t("redeem.soldOut");
  if (props.isLimitReached(item)) return t("redeem.limitReached");
  const state = getRedeemTimeState(item);
  if (state === "before") return t("redeem.notStarted");
  if (state === "after") return t("redeem.endedShort");
  return "";
};

// 标题最多展示 3 行：仅在内容被截断时才启用 el-tooltip 展示完整标题
const titleRefs = new Map<number, HTMLElement>();
const titleOverflow = reactive<Record<number, boolean>>({});
let titleResizeObserver: ResizeObserver | null = null;

const measureTitleOverflow = () => {
  titleRefs.forEach((el, id) => {
    titleOverflow[id] = el.scrollHeight > el.clientHeight + 1;
  });
};

const setTitleRef = (
  id: number,
  el: Element | ComponentPublicInstance | null
) => {
  const node = el instanceof HTMLElement ? el : null;
  const prev = titleRefs.get(id);
  if (prev === node) return;
  if (prev) titleResizeObserver?.unobserve(prev);
  if (node) {
    titleRefs.set(id, node);
    titleResizeObserver?.observe(node);
  } else {
    titleRefs.delete(id);
    delete titleOverflow[id];
  }
  nextTick(measureTitleOverflow);
};

onMounted(() => {
  if (typeof ResizeObserver !== "undefined") {
    titleResizeObserver = new ResizeObserver(measureTitleOverflow);
    titleRefs.forEach(el => titleResizeObserver?.observe(el));
  }
  nextTick(measureTitleOverflow);
});

watch(
  () => props.source,
  async () => {
    await nextTick();
    titleRefs.forEach(el => titleResizeObserver?.observe(el));
    measureTitleOverflow();
  },
  { deep: true }
);

onBeforeUnmount(() => {
  titleResizeObserver?.disconnect();
  titleResizeObserver = null;
  titleRefs.clear();
  mobileMediaQuery?.removeEventListener("change", handleMobileChange);
});
</script>

<template>
  <div class="goods-grid" :class="{ 'is-mobile': isMobile }">
    <el-card
      v-for="item in props.source"
      :key="item.id"
      class="goods-card"
      shadow="hover"
    >
      <div class="goods-cover">
        <el-image
          class="goods-img"
          :src="getImageUrl(item.imageUrl)"
          :fit="'contain'"
          :preview-src-list="item.imageUrl ? [getImageUrl(item.imageUrl)] : []"
          :initial-index="0"
          preview-teleported
          hide-on-click-modal
          loading="lazy"
          :alt="item.title"
        />
        <div v-if="coverMaskText(item)" class="cover-mask">
          <span class="cover-mask-badge">{{ coverMaskText(item) }}</span>
        </div>
        <div v-if="item.imageUrl" class="cover-zoom-hint">
          <el-icon><ZoomIn /></el-icon>
          <span>{{ t("redeem.clickToViewLarge") }}</span>
        </div>
      </div>
      <el-tooltip
        :content="item.title"
        :disabled="!titleOverflow[item.id]"
        placement="top"
      >
        <div :ref="el => setTitleRef(item.id, el)" class="goods-title">
          {{ item.title }}
        </div>
      </el-tooltip>
      <div class="goods-tags">
        <el-tag effect="plain" round>{{ item.category }}</el-tag>
        <el-tag
          v-if="item.maxRedeemCount != null && Number(item.maxRedeemCount) > 0"
          effect="plain"
          round
        >
          {{ t("redeem.perUserLimit", { count: item.maxRedeemCount }) }}
        </el-tag>
        <el-tag
          v-if="hasRedeemTime(item) || isRedeemSoldOut(item)"
          :type="statusTagType(item)"
          effect="plain"
          round
        >
          {{ statusText(item) }}
        </el-tag>
      </div>
      <div v-if="hasRedeemTime(item)" class="goods-time">
        <div class="goods-time-label">{{ t("redeem.redeemTime") }}</div>
        <div class="goods-time-row">
          <span class="goods-time-key">{{ t("redeem.timeStart") }}</span>
          <span class="goods-time-value">{{ timeText(item.startTime) }}</span>
        </div>
        <div class="goods-time-row">
          <span class="goods-time-key">{{ t("redeem.timeEnd") }}</span>
          <span class="goods-time-value">{{ timeText(item.endTime) }}</span>
        </div>
      </div>
      <div class="goods-stock">
        <span class="stock-label">{{ t("redeem.stock") }}：</span>
        <span class="stock-value" :class="{ 'is-out': isRedeemSoldOut(item) }">
          {{ stockText(item) }}
        </span>
      </div>
      <div class="goods-footer">
        <div class="goods-price">
          {{ pointsOf(item) }}
          <span class="goods-unit">{{ t("redeem.points") }}</span>
        </div>
        <el-tooltip
          :disabled="
            !(
              isCrossSite(item) ||
              props.isLimitReached(item) ||
              (isStatusOk(item) && pointsInsufficient(item))
            )
          "
          :content="
            isCrossSite(item)
              ? t('redeem.crossSiteTip')
              : props.isLimitReached(item)
                ? t('redeem.limitReachedTip')
                : t('redeem.pointsInsufficientTip', { diff: pointsShort(item) })
          "
          placement="top"
        >
          <span class="btn-wrap">
            <el-button
              type="primary"
              color="#000"
              @click="handleRedeem(item)"
              :disabled="!canRedeem(item)"
              :loading="props.redeemingId === item.id"
            >
              <span class="font-[700]">{{ t("redeem.redeem") }}</span>
            </el-button>
          </span>
        </el-tooltip>
      </div>
    </el-card>
  </div>
</template>

<style lang="scss" scoped>
.goods-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 16px;
}

.goods-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 12px;
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;
}

.goods-card:hover {
  transform: translateY(-4px);
}

.goods-card :deep(.el-card__body) {
  display: flex;
  flex: 1;
  flex-direction: column;
  padding: 12px;
}

:deep(.el-tag) {
  font-size: 12px;
  font-weight: 600;
  color: #0a0a0a;
  border-color: #0a0a0a20;
}

/* 商品图 + 告罄/未开始/已结束 蒙层（电商风格居中圆形角标） */
.goods-cover {
  position: relative;
  width: 100%;
  aspect-ratio: 1 / 1;
  overflow: hidden;
  background: #f5f5f5;
  border-radius: 8px;
}

.goods-img {
  width: 100%;
  height: 100%;
  cursor: zoom-in;
}

.goods-img :deep(img) {
  cursor: zoom-in;
}

.goods-title {
  display: -webkit-box;
  min-height: 60px;
  margin-top: 10px;
  overflow: hidden;
  font-size: 15px;
  font-weight: 500;
  line-height: 20px;
  color: #0a0a0a;
  word-break: break-word;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
}

.goods-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  min-height: 24px;
  margin-top: 8px;
}

.goods-time {
  margin-top: 6px;
  font-size: 12px;
  line-height: 1.5;
  color: #909399;
}

.goods-time-label {
  margin-bottom: 2px;
  font-weight: 500;
}

.goods-time-row {
  display: flex;
  gap: 4px;
  align-items: baseline;
  white-space: nowrap;
}

.goods-time-key {
  flex: none;
  color: #a8abb2;
}

.goods-time-value {
  font-variant-numeric: tabular-nums;
  color: #606266;
}

.goods-stock {
  display: flex;
  align-items: center;
  margin-top: 6px;
  font-size: 12px;
}

.stock-label {
  color: #909399;
}

.stock-value {
  font-weight: 600;
  color: #303133;
}

.stock-value.is-out {
  color: #dc2626;
}

.btn-wrap {
  display: inline-flex;
}

.goods-footer {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  padding-top: 10px;
  margin-top: auto;
}

.goods-price {
  font-size: 18px;
  font-weight: 700;
  color: #ff5000;
}

.goods-unit {
  font-size: 12px;
  font-weight: 400;
  color: #909399;
}

.cover-mask {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  background: rgb(0 0 0 / 28%);
}

.cover-mask-badge {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 96px;
  height: 96px;
  padding: 8px;
  font-size: 16px;
  font-weight: 700;
  line-height: 1.25;
  color: #fff;
  text-align: center;
  letter-spacing: 1px;
  overflow-wrap: break-word;
  background: rgb(0 0 0 / 60%);
  border: 2px solid rgb(255 255 255 / 70%);
  border-radius: 50%;
}

.cover-zoom-hint {
  position: absolute;
  right: 8px;
  bottom: 8px;
  display: inline-flex;
  gap: 4px;
  align-items: center;
  padding: 3px 8px;
  font-size: 12px;
  line-height: 1.4;
  color: #fff;
  white-space: nowrap;
  pointer-events: none;
  background: rgb(0 0 0 / 55%);
  border-radius: 999px;
  transition: background 0.2s ease;
}

.goods-card:hover .cover-zoom-hint {
  background: rgb(0 0 0 / 72%);
}

/* ===== 移动端：两列紧凑卡片（.is-mobile 由 matchMedia 768px 挂到根节点） ===== */
.goods-grid.is-mobile {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;

  .goods-card {
    border-radius: 10px;
  }

  .goods-card :deep(.el-card__body) {
    padding: 6px;
  }

  .goods-cover {
    border-radius: 6px;
  }

  .goods-title {
    min-height: 54px;
    margin-top: 6px;
    font-size: 13px;
    line-height: 18px;
  }

  :deep(.el-tag) {
    height: 20px;
    padding: 0 7px;
    font-size: 11px;
  }

  .goods-tags {
    gap: 4px;
    min-height: 20px;
    margin-top: 6px;
  }

  .goods-time {
    margin-top: 4px;
    font-size: 11px;
  }

  /* 时间值放不下时允许折行，避免撑破卡片 */
  .goods-time-row {
    flex-wrap: wrap;
    row-gap: 0;
    white-space: normal;
  }

  .goods-stock {
    margin-top: 4px;
    font-size: 11px;
  }

  .goods-footer {
    gap: 4px;
    padding-top: 8px;
  }

  .goods-price {
    font-size: 15px;
  }

  .goods-unit {
    font-size: 11px;
  }

  .goods-footer :deep(.el-button) {
    height: 28px;
    padding: 0 8px;
    font-size: 12px;
  }

  .cover-mask-badge {
    width: 68px;
    height: 68px;
    padding: 5px;
    font-size: 13px;
    letter-spacing: 0.5px;
  }

  .cover-zoom-hint {
    right: 6px;
    bottom: 6px;
    padding: 4px;
  }

  /* 小卡片上空间有限，只保留放大图标 */
  .cover-zoom-hint span {
    display: none;
  }
}
</style>
