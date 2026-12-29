<template>
  <div
    class="re-pagination"
    :class="isMobile ? 'is-mobile' : `is-${align}`"
    :style="{
      marginTop: `${marginTop}px`,
      marginBottom: `${marginBottom}px`
    }"
  >
    <el-pagination
      :current-page="currentPage"
      :page-size="pageSize"
      :total="total"
      :background="background || isMobile"
      :small="isMobile"
      :pager-count="isMobile ? 5 : 7"
      :prev-text="isMobile ? t('common.prevPage') : ''"
      :next-text="isMobile ? t('common.nextPage') : ''"
      :layout="isMobile ? 'prev, slot, next' : desktopLayout || defaultLayout"
      @current-change="handleCurrentChange"
    >
      <span v-if="isMobile" class="re-pagination-info">
        {{
          t("common.pageInfo", {
            current: currentPage,
            total: totalPages
          })
        }}
      </span>
    </el-pagination>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";

/**
 * 通用分页：
 * - 桌面端：原样使用 el-pagination，layout 可通过 desktopLayout 定制；
 * - 移动端（≤768px）：统一为单行紧凑分页「上一页 第 x / y 页 下一页」，
 *   胶囊按钮 + 居中，宽度约 210px，375 视口下不会溢出、不换行；
 *   与桌面端一致：始终显示分页器（只有一页时也显示，均为禁用态）。
 */
const props = withDefaults(
  defineProps<{
    currentPage: number;
    pageSize: number;
    total?: number;
    /** 桌面端 layout，默认带 total 与 jumper */
    desktopLayout?: string;
    /** 桌面端是否使用 background 样式；移动端始终使用胶囊样式 */
    background?: boolean;
    /** 桌面端对齐方式，移动端固定居中 */
    align?: "left" | "center" | "right";
    marginTop?: number;
    marginBottom?: number;
  }>(),
  {
    total: 0,
    desktopLayout: "",
    background: true,
    align: "right",
    marginTop: 14,
    marginBottom: 0
  }
);

const emit = defineEmits<{
  (e: "update:currentPage", page: number): void;
  (e: "current-change", page: number): void;
}>();

const { t } = useI18n();
const defaultLayout = "total, prev, pager, next, jumper";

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
onBeforeUnmount(() => {
  mobileMediaQuery?.removeEventListener("change", handleMobileChange);
});

const totalPages = computed(() =>
  Math.max(1, Math.ceil((props.total || 0) / (props.pageSize || 1)))
);

const handleCurrentChange = (page: number) => {
  emit("update:currentPage", page);
  emit("current-change", page);
};
</script>

<style scoped>
.re-pagination {
  display: flex;
  align-items: center;
  width: 100%;
  max-width: 100%;
}

.re-pagination.is-left {
  justify-content: flex-start;
}

.re-pagination.is-center {
  justify-content: center;
}

.re-pagination.is-right {
  justify-content: flex-end;
}

/* ===== 移动端：胶囊按钮 + 页码指示 ===== */
.re-pagination.is-mobile {
  justify-content: center;
}

.re-pagination.is-mobile :deep(.el-pagination.is-background) {
  --el-pagination-button-width-small: 60px;
  --el-pagination-button-height-small: 32px;
  --el-pagination-font-size-small: 13px;
  --el-pagination-button-bg-color: #ecf5ff;
  --el-pagination-button-color: #409eff;
  --el-pagination-border-radius: 16px;
  --el-disabled-bg-color: #f5f7fa;
  --el-text-color-placeholder: #c0c4cc;
}

.re-pagination.is-mobile :deep(.el-pagination.is-background .btn-prev),
.re-pagination.is-mobile :deep(.el-pagination.is-background .btn-next) {
  margin: 0;
  font-weight: 500;
  transition: background-color 0.2s;
}

.re-pagination.is-mobile
  :deep(.el-pagination.is-background .btn-prev:not(:disabled):hover),
.re-pagination.is-mobile
  :deep(.el-pagination.is-background .btn-next:not(:disabled):hover) {
  background-color: #dcebff;
}

.re-pagination.is-mobile
  :deep(.el-pagination.is-background .btn-prev:not(:disabled):active),
.re-pagination.is-mobile
  :deep(.el-pagination.is-background .btn-next:not(:disabled):active) {
  background-color: #d0e5ff;
}

.re-pagination.is-mobile .re-pagination-info {
  flex-shrink: 0;
  padding: 0 10px;
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  color: #606266;
  white-space: nowrap;
}
</style>
