<script setup lang="ts">
import { type getExchangeListItem } from "@/api/pmApi";
import { useI18n } from "vue-i18n";
import dayjs from "dayjs";
import { hasRedeemTime, isInRedeemTime, getRedeemTimeState } from "../../utils";

const { t } = useI18n();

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

// 是否可兑换：未售罄、在兑换时间内且积分足够
const canRedeem = (item: getExchangeListItem) =>
  !item.soldOut &&
  isInRedeemTime(item) &&
  props.redeemablePoints >= pointsOf(item);

// 状态是否允许兑换（未售罄且在兑换时间内，不考虑积分）
const isStatusOk = (item: getExchangeListItem) =>
  !item.soldOut && isInRedeemTime(item);

// 积分是否不足 / 还差多少分
const pointsInsufficient = (item: getExchangeListItem) =>
  props.redeemablePoints < pointsOf(item);
const pointsShort = (item: getExchangeListItem) =>
  Math.max(pointsOf(item) - props.redeemablePoints, 0);

// 库存展示：cnt 为 null/负数=不限，0/售罄标记=已售罄
const stockText = (item: getExchangeListItem) => {
  if (item.soldOut) return t("redeem.soldOut");
  const v = item.cnt;
  if (v == null || Number(v) < 0) return t("redeem.unlimited");
  return String(v);
};

// 状态标签文案/类型：售罄优先，其次未开始/已结束/兑换中
const statusText = (item: getExchangeListItem) => {
  if (item.soldOut) return t("redeem.soldOut");
  const state = getRedeemTimeState(item);
  if (state === "before") return t("redeem.notStarted");
  if (state === "after") return t("redeem.redeemEnded");
  return t("redeem.redeeming");
};

const statusTagType = (item: getExchangeListItem) => {
  if (item.soldOut) return "danger";
  return getRedeemTimeState(item) === "in" ? "success" : "info";
};

// 图片上叠加的「告罄 / 未开始 / 已结束」蒙层文案（空则不显示）
const coverMaskText = (item: getExchangeListItem) => {
  if (item.soldOut) return t("redeem.soldOut");
  const state = getRedeemTimeState(item);
  if (state === "before") return t("redeem.notStarted");
  if (state === "after") return t("redeem.endedShort");
  return "";
};
</script>

<template>
  <div class="goods-grid">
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
          :fit="'cover'"
        />
        <div v-if="coverMaskText(item)" class="cover-mask">
          <span class="cover-mask-badge">{{ coverMaskText(item) }}</span>
        </div>
      </div>
      <div class="goods-title" :title="item.title">{{ item.title }}</div>
      <div class="goods-tags">
        <el-tag effect="plain" round>{{ item.category }}</el-tag>
        <el-tag
          v-if="hasRedeemTime(item) || item.soldOut"
          :type="statusTagType(item)"
          effect="plain"
          round
        >
          {{ statusText(item) }}
        </el-tag>
      </div>
      <div v-if="hasRedeemTime(item)" class="goods-time">
        {{ t("redeem.redeemTime") }}：{{ timeText(item.startTime) }} ~
        {{ timeText(item.endTime) }}
      </div>
      <div class="goods-stock">
        <span class="stock-label">{{ t("redeem.stock") }}：</span>
        <span class="stock-value" :class="{ 'is-out': item.soldOut }">
          {{ stockText(item) }}
        </span>
      </div>
      <div class="goods-footer">
        <div class="goods-price">
          {{ pointsOf(item) }}
          <span class="goods-unit">{{ t("redeem.points") }}</span>
        </div>
        <el-tooltip
          :disabled="!(isStatusOk(item) && pointsInsufficient(item))"
          :content="
            t('redeem.pointsInsufficientTip', { diff: pointsShort(item) })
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


@media (width <= 768px) {
  .goods-grid {
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: 10px;
  }

  .goods-card :deep(.el-card__body) {
    padding: 8px;
  }

  .cover-mask-badge {
    width: 76px;
    height: 76px;
    font-size: 16px;
  }
}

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
}

.goods-title {
  display: -webkit-box;
  min-height: 40px;
  margin-top: 10px;
  overflow: hidden;
  font-size: 15px;
  font-weight: 500;
  line-height: 20px;
  color: #0a0a0a;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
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
  color: #909399;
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
  background: rgb(0 0 0 / 28%);
}

.cover-mask-badge {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 96px;
  height: 96px;
  font-size: 20px;
  font-weight: 700;
  color: #fff;
  letter-spacing: 2px;
  background: rgb(0 0 0 / 60%);
  border: 2px solid rgb(255 255 255 / 70%);
  border-radius: 50%;
}
</style>
