<template>
  <div class="redeem-manage">
    <el-tabs v-model="activeSub" class="redeem-manage-tabs">
      <el-tab-pane :label="t('redeemManage.goodsTab')" name="goods">
        <RedeemGoods />
      </el-tab-pane>
      <el-tab-pane :label="t('redeemManage.historyTab')" name="history" lazy>
        <ExchangeHistory />
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import RedeemGoods from "./RedeemGoods.vue";
import ExchangeHistory from "./ExchangeHistory.vue";

const { t } = useI18n();
// 默认进入「兑换商品维护」
const activeSub = ref("goods");
</script>

<style scoped>
.redeem-manage {
  width: 100%;
  min-width: 0;
}

.redeem-manage-tabs :deep(.el-tabs__header) {
  margin-bottom: 16px;
}

.redeem-manage-tabs :deep(.el-tabs__item) {
  font-size: 15px;
  font-weight: 500;
}

.redeem-manage-tabs :deep(.el-tabs__item.is-active) {
  color: #2563eb;
}
</style>
