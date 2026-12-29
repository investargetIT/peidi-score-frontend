<template>
  <div ref="rootRef" class="re-back-top-host">
    <transition name="backtop">
      <button
        v-if="visible"
        type="button"
        class="re-back-top-btn"
        :aria-label="t('common.backToTop')"
        :title="t('common.backToTop')"
        @click="scrollToTop"
      >
        <el-icon><Top /></el-icon>
      </button>
    </transition>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { useI18n } from "vue-i18n";
import { Top } from "@element-plus/icons-vue";

/**
 * 全局「一键回到顶部」：
 * - 放在布局内容区（el-scrollbar 内部），自动定位所在滚动容器；
 * - 页面滚动超过阈值后出现，点击平滑回到顶部；
 * - 桌面端、移动端统一使用。
 */
const { t } = useI18n();
const route = useRoute();
const rootRef = ref<HTMLElement | null>(null);
const visible = ref(false);
const THRESHOLD = 240;
let scrollTarget: HTMLElement | Window | null = null;

const getScrollTop = () =>
  scrollTarget instanceof HTMLElement ? scrollTarget.scrollTop : window.scrollY;

const updateVisible = () => {
  visible.value = getScrollTop() > THRESHOLD;
};

const scrollToTop = () => {
  if (scrollTarget instanceof HTMLElement) {
    scrollTarget.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
};

onMounted(() => {
  scrollTarget =
    rootRef.value?.closest<HTMLElement>(".el-scrollbar__wrap") ?? window;
  scrollTarget.addEventListener("scroll", updateVisible, { passive: true });
  updateVisible();
});

// 路由切换后内容高度/滚动位置会变化，重新计算一次显示状态
watch(
  () => route.fullPath,
  () => {
    nextTick(updateVisible);
  }
);

onBeforeUnmount(() => {
  scrollTarget?.removeEventListener("scroll", updateVisible);
  scrollTarget = null;
});
</script>

<style scoped>
.re-back-top-btn {
  position: fixed;
  right: 24px;
  bottom: calc(28px + env(safe-area-inset-bottom));
  z-index: 900;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  font-size: 20px;
  color: #409eff;
  cursor: pointer;
  background: #fff;
  border: 1px solid #e4e7ed;
  border-radius: 50%;
  box-shadow: 0 4px 14px rgb(0 0 0 / 12%);
  transition:
    background-color 0.2s,
    box-shadow 0.2s,
    transform 0.2s;
}

.re-back-top-btn:hover {
  background: #f2f8ff;
  box-shadow: 0 6px 18px rgb(64 158 255 / 25%);
  transform: translateY(-2px);
}

.re-back-top-btn:active {
  transform: scale(0.95);
}

.backtop-enter-active,
.backtop-leave-active {
  transition:
    opacity 0.2s,
    transform 0.2s;
}

.backtop-enter-from,
.backtop-leave-to {
  opacity: 0;
  transform: translateY(8px);
}
</style>
