<template>
  <el-card class="exchange-history-card">
    <div class="exchange-title">{{ t("redeemMonitor.title") }}</div>

    <!-- 说明条：说明本页用途 -->
    <div class="history-sub-bar">
      <div class="bar-tip">{{ t("redeemMonitor.titleTip") }}</div>
    </div>

    <!-- 当前基地：普通账号固定本基地；基地 3 管理员可切换 -->
    <div v-if="mySite" class="my-site-bar">
      <span class="my-site-icon">
        <el-icon><Location /></el-icon>
      </span>
      <span class="my-site-label">{{
        canSwitchSite
          ? t("redeemMonitor.switchSite")
          : t("redeemMonitor.mySite")
      }}</span>
      <el-select
        v-if="canSwitchSite"
        v-model="selectedSiteId"
        class="my-site-select"
        :style="{ '--site-select-width': siteSelectWidth }"
        :placeholder="t('redeemManage.baseSitePlaceholder')"
        @change="handleSiteChange"
      >
        <el-option
          v-for="site in siteList"
          :key="site.id"
          :label="site.siteName"
          :value="site.id"
        />
      </el-select>
      <el-tag
        v-else-if="mySite.siteName"
        effect="plain"
        round
        class="my-site-tag"
      >
        {{ mySite.siteName }}
      </el-tag>
    </div>

    <!-- 筛选 + 批量操作 工具栏 -->
    <div class="filter-bar">
      <el-form :model="searchForm" inline class="filter-form">
        <el-form-item
          class="filter-item"
          :label="t('redeemMonitor.userName')"
          prop="userName"
        >
          <el-input
            v-model="searchForm.userName"
            clearable
            :placeholder="t('redeemMonitor.pleaseEnterUserName')"
            @keyup.enter="handleSearch"
          />
        </el-form-item>
        <el-form-item
          class="filter-item"
          :label="t('redeemMonitor.redeemStatus')"
          prop="redeemReview"
        >
          <el-select
            v-model="searchForm.redeemReview"
            clearable
            :placeholder="t('redeemMonitor.pleaseSelectStatus')"
          >
            <el-option :label="t('redeemMonitor.approved')" value="1" />
            <el-option :label="t('redeemMonitor.pending')" value="0" />
          </el-select>
        </el-form-item>

        <el-form-item class="filter-item filter-item-actions">
          <el-button type="primary" @click="handleSearch">
            {{ t("redeemMonitor.query") }}
          </el-button>
          <el-button @click="handleReset">{{
            t("redeemMonitor.reset")
          }}</el-button>
        </el-form-item>
      </el-form>

      <div class="filter-actions">
        <Space>
          <el-button
            type="primary"
            :loading="batchPassing"
            :disabled="batchPassing"
            @click="handleBatchPass"
          >
            <el-icon class="el-icon--right"><Check /></el-icon>
            {{ t("redeemMonitor.batchPass") }}
          </el-button>
          <ExHistoryExport :site-id="mySiteId" />
        </Space>
      </div>
    </div>

    <el-table
      :data="exchangeList"
      class="exchange-table no-border-table"
      header-row-class-name="exchange-header"
    >
      <template #empty>
        <div
          style="
            padding: 40px 0;
            font-size: 18px;
            color: #888;
            text-align: center;
          "
        >
          {{ t("redeemMonitor.noExchangeRecords") }}
        </div>
      </template>
      <el-table-column
        prop="createdAt"
        :label="t('redeemMonitor.exchangeDate')"
        width="150"
      >
        <template #default="scope">
          {{ dayjs(scope.row.createdAt).format("YYYY-MM-DD HH:mm:ss") }}
        </template>
      </el-table-column>
      <el-table-column
        prop="userName"
        :label="t('redeemMonitor.userName')"
        min-width="180"
      >
        <template #default="scope">
          <div class="item-cell">
            <el-avatar :size="28" :src="scope.row.avatarUrl || Avatar" />
            <div class="user-info">
              <div class="user-name">{{ scope.row.userName }}</div>
              <div class="user-points">
                <span class="points-item points-long">
                  <span class="dot dot-long"></span
                  >{{ t("redeemMonitor.longTermShort")
                  }}{{ scope.row.lifeTimePoints }}
                </span>
                <span class="points-sep">/</span>
                <span class="points-item points-redeem">
                  <span class="dot dot-redeem"></span
                  >{{ t("redeemMonitor.redeemableShort")
                  }}{{ scope.row.redeemablePoints }}
                </span>
              </div>
            </div>
          </div>
        </template>
      </el-table-column>
      <el-table-column
        prop="remark"
        :label="t('redeemMonitor.itemName')"
        min-width="250"
      />
      <el-table-column
        prop="pointsChange"
        :label="t('redeemMonitor.pointsChange')"
        width="120"
      />
      <el-table-column
        prop="redeemReview"
        :label="t('redeemMonitor.status')"
        width="150"
        align="center"
      >
        <template #default="scope">
          <!-- 已审核状态 -->
          <span
            v-if="scope.row.redeemReview"
            class="status-pill status-approved"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.5"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
              <polyline points="22 4 12 14.01 9 11.01"></polyline>
            </svg>
            <span>{{ t("redeemMonitor.approved") }}</span>
          </span>
          <!-- 待审核状态 -->
          <span v-else class="status-pill status-pending">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.5"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <circle cx="12" cy="12" r="10"></circle>
              <polyline points="12 6 12 12 16 14"></polyline>
            </svg>
            <span>{{ t("redeemMonitor.pending") }}</span>
          </span>
        </template>
      </el-table-column>
      <el-table-column
        prop="redeemReviewUserName"
        :label="t('redeemMonitor.redeemReviewUserName')"
        width="120"
      />
      <el-table-column
        prop="operation"
        :label="t('redeemMonitor.operation')"
        width="230"
        align="center"
      >
        <template #default="scope">
          <div class="op-actions">
            <button
              v-if="!scope.row.redeemReview"
              class="btn-action btn-reject"
              @click="handleReview(scope.row, 'reject')"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.5"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M18 6 6 18"></path>
                <path d="m6 6 12 12"></path>
              </svg>
              {{ t("redeemMonitor.reject") }}
            </button>

            <button
              v-if="!scope.row.redeemReview"
              class="btn-action btn-pass"
              @click="handleReview(scope.row, 'approvePass')"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.5"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M20 6 9 17 4 12"></path>
              </svg>
              {{ t("redeemMonitor.pass") }}
            </button>
          </div>
        </template>
      </el-table-column>
    </el-table>
    <div class="flex justify-end items-center mt-[14px]">
      <el-pagination
        v-model:current-page="pagination.pageNo"
        v-model:page-size="pagination.pageSize"
        :page-sizes="[30, 50, 100]"
        background
        layout="total, sizes, prev, pager, next, jumper"
        :total="pagination.total"
      />
    </div>
  </el-card>
</template>

<script lang="ts" setup>
import { computed, onMounted, reactive, ref, watch } from "vue";
import { getRecordPage, updateRecord } from "@/api/pmApi";
import dayjs from "dayjs";
import { ElMessageBox } from "element-plus";
import { Location } from "@element-plus/icons-vue";
import { useI18n } from "vue-i18n";
import { ElMessage } from "element-plus";
import Avatar from "@/assets/user.jpg";
import {
  fetchSiteList,
  resolveUserSite,
  isHangzhouSiteAdmin
} from "@/utils/site";
import ExHistoryExport from "./components/exHistoryExport.vue";

const { t } = useI18n();

const exchangeList = ref([]);

// 解析用户信息
const parseDataSource = () => {
  let dataSource: { id?: string | number; username?: string } = {};
  try {
    dataSource = JSON.parse(localStorage.getItem("dataSource") || "{}");
  } catch (e) {
    console.warn("解析用户信息失败:", e);
  }

  if (!dataSource?.id) {
    ElMessage.warning(t("redeemMonitor.parseUserInfoFailed"));
    return null;
  }

  return dataSource;
};

// 点击审核
const handleReview = (row: any, status: "approvePass" | "reject") => {
  // 获取当前用户信息
  // const dataSource = JSON.parse(localStorage.getItem("dataSource") || "{}");
  // console.log("审核兑换记录", row, dataSource?.id);

  const dataSource = parseDataSource();
  if (!dataSource) {
    return;
  }

  if (status === "approvePass") {
    ElMessageBox.confirm(
      `${t("redeemMonitor.confirmPassExchangeRecord")} 【${row.userName} - ${row.remark}】`,
      t("redeemMonitor.pass"),
      {
        confirmButtonText: t("redeemMonitor.confirm"),
        cancelButtonText: t("redeemMonitor.cancel"),
        type: "warning"
      }
    )
      .then(() => {
        fetchUpdateRecord({
          id: row.id,
          redeemReview: 1,
          redeemReviewUserId: dataSource?.id
        });
      })
      .catch(() => {});
  } else if (status === "reject") {
    ElMessageBox.confirm(
      `${t("redeemMonitor.confirmRejectExchangeRecord")} 【${row.userName} - ${row.remark}】？`,
      t("redeemMonitor.reject"),
      {
        confirmButtonText: t("redeemMonitor.confirm"),
        cancelButtonText: t("redeemMonitor.cancel"),
        type: "warning"
      }
    )
      .then(() => {
        fetchUpdateRecord({
          id: row.id,
          redeemReview: 2,
          redeemReviewUserId: dataSource?.id
        });
      })
      .catch(() => {});
  }
};

//#region 分页逻辑
const pagination = reactive({
  total: 0,
  pageSize: 30,
  pageNo: 1
});
// // 分页大小改变
// const handleSizeChange = (val: number) => {
//   pagination.pageSize = val;
//   // fetchRecordPage();
// };
// // 分页当前页改变
// const handleCurrentChange = (val: number) => {
//   pagination.pageNo = val;
//   // fetchRecordPage();
// };
//#endregion

//#region 搜索逻辑
const searchForm = reactive({
  userName: "",
  redeemReview: ""
});
const handleSearch = () => {
  fetchRecordPage();
};
const handleSearchStr = () => {
  const searchStr = [
    {
      searchName: "pointTypeId",
      searchType: "equals",
      searchValue: '"97"'
    }
  ];
  if (searchForm.userName) {
    searchStr.push({
      searchName: "username",
      searchType: "like",
      searchValue: searchForm.userName
    });
  }
  if (searchForm.redeemReview) {
    searchStr.push({
      searchName: "redeemReview",
      searchType: "equals",
      searchValue: `"${searchForm.redeemReview}"`
    });
  }
  return JSON.stringify(searchStr);
};

// 当前管理员所属基地：普通账号只能看本基地；基地 3 管理员可切换查看其他基地
const mySite = ref<{ id: string; siteName: string } | null>(null);
// 基地 3 管理员才允许切换基地
const canSwitchSite = isHangzhouSiteAdmin();
// 基地枚举与当前选中的基地
const siteList = ref<Array<{ id: string; siteName: string }>>([]);
const selectedSiteId = ref("");
const mySiteId = computed(() => selectedSiteId.value || mySite.value?.id || "");
// 基地下拉宽度按最长基地名自适应，尽量完整展示名称
const siteSelectWidth = computed(() => {
  const maxLength = siteList.value.reduce(
    (max, site) => Math.max(max, site.siteName?.length || 0),
    0
  );
  return `${Math.min(Math.max(maxLength * 14 + 64, 168), 320)}px`;
});
// 切换基地：回到第一页重新拉取该基地的兑换记录
const handleSiteChange = () => {
  pagination.pageNo = 1;
  fetchRecordPage();
};
// 重置搜索
const handleReset = () => {
  searchForm.userName = "";
  searchForm.redeemReview = "";
  fetchRecordPage();
};
//#endregion

//#region 请求逻辑
// 获取兑换记录
const fetchRecordPage = () => {
  // 没有归属基地时不发请求，避免拉到全部基地的兑换记录
  if (mySiteId.value === "") {
    exchangeList.value = [];
    pagination.total = 0;
    return;
  }
  getRecordPage({
    pageNo: pagination.pageNo,
    pageSize: pagination.pageSize,
    dataSource: mySiteId.value,
    searchStr: handleSearchStr(),
    sortStr: JSON.stringify([{ sortName: "createdAt", sortType: "desc" }])
  })
    .then((res: any) => {
      if (res.code === 200) {
        // console.log("兑换记录", res.data || []);

        // 如果当前页大于总页数，重置为最后一页 排除总页数为0的情况
        if (res.data?.current > res.data?.pages && res.data?.total !== 0) {
          pagination.pageNo = res.data?.pages;
          return;
        }

        // 更新总页数
        pagination.total = res.data?.total || 0;

        exchangeList.value = res.data?.records || [];
      } else {
        ElMessage.error(
          res.msg || t("redeemMonitor.fetchExchangeRecordFailed")
        );
      }
    })
    .catch((err: any) => {
      ElMessage.error(
        err.message || t("redeemMonitor.fetchExchangeRecordFailed")
      );
    });
};
// 审核兑换记录
const fetchUpdateRecord = (data: any) => {
  updateRecord(data)
    .then((res: any) => {
      if (res.code === 200) {
        // console.log("审核兑换记录", res.data || []);
        ElMessage.success(t("redeemMonitor.operationSuccess"));
        fetchRecordPage();
      } else {
        ElMessage.error(
          res.msg || t("redeemMonitor.approveExchangeRecordFailed")
        );
      }
    })
    .catch((err: any) => {
      ElMessage.error(
        err.message || t("redeemMonitor.approveExchangeRecordFailed")
      );
    });
};
//#endregion

onMounted(async () => {
  // 先确定当前管理员所属基地，再按基地拉取兑换记录
  mySite.value = await resolveUserSite();
  if (canSwitchSite) {
    siteList.value = await fetchSiteList();
    selectedSiteId.value = mySite.value?.id || "";
  }
  if (!mySite.value) {
    ElMessage.warning(t("redeemMonitor.siteNotFound"));
  }
  fetchRecordPage();
});

// 监听分页参数变化
watch(() => [pagination.pageNo, pagination.pageSize], fetchRecordPage);

/** 一键通过进行中（防重复点击 + 按钮 loading） */
const batchPassing = ref(false);
/** 全量拉取待审核记录时的每页条数（与分页可选上限一致） */
const BATCH_FETCH_PAGE_SIZE = 100;
/** 批量审核并发数，避免一次性打爆后端接口 */
const BATCH_UPDATE_CONCURRENCY = 5;

/** 按当前基地 + 当前筛选条件，分页拉取所有待审核记录（不限当前页） */
const fetchAllPendingRecords = async (): Promise<any[]> => {
  const pending: any[] = [];
  let pageNo = 1;
  let total = 0;
  do {
    const res: any = await getRecordPage({
      pageNo,
      pageSize: BATCH_FETCH_PAGE_SIZE,
      dataSource: mySiteId.value,
      searchStr: handleSearchStr(),
      sortStr: JSON.stringify([{ sortName: "createdAt", sortType: "desc" }])
    });
    if (res?.code !== 200) {
      throw new Error(res?.msg || t("redeemMonitor.fetchExchangeRecordFailed"));
    }
    const records = Array.isArray(res.data?.records) ? res.data.records : [];
    total = Number(res.data?.total) || 0;
    records.forEach((item: any) => {
      if (!item?.redeemReview) pending.push(item);
    });
    if (!records.length) break;
    pageNo += 1;
  } while ((pageNo - 1) * BATCH_FETCH_PAGE_SIZE < total);
  return pending;
};

/** 并发执行审核（限制并发数），返回成功 / 失败条数 */
const approveRecordsWithLimit = async (
  items: any[],
  updateUserId: any
): Promise<{ succeeded: number; failed: number }> => {
  let succeeded = 0;
  let failed = 0;
  let cursor = 0;
  const worker = async () => {
    while (cursor < items.length) {
      const item = items[cursor++];
      try {
        const res: any = await updateRecord({
          id: item.id,
          redeemReview: 1,
          redeemReviewUserId: updateUserId
        });
        if (res?.code === 200) succeeded += 1;
        else failed += 1;
      } catch {
        failed += 1;
      }
    }
  };
  const workerCount = Math.min(BATCH_UPDATE_CONCURRENCY, items.length);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  return { succeeded, failed };
};

// 批量通过（一键通过全部待审核记录）
const handleBatchPass = async () => {
  if (batchPassing.value) return;
  const dataSource = parseDataSource();
  if (!dataSource) {
    return;
  }
  if (mySiteId.value === "") {
    ElMessage.warning(t("redeemMonitor.siteNotFound"));
    return;
  }

  batchPassing.value = true;
  try {
    // 先全量拉取当前基地 + 当前筛选下的所有待审核记录，再确认通过
    const pendingItems = await fetchAllPendingRecords();
    if (pendingItems.length === 0) {
      ElMessage.warning(t("redeemMonitor.noPendingRecords"));
      return;
    }

    try {
      await ElMessageBox.confirm(
        t("redeemMonitor.confirmBatchPassAll", {
          count: pendingItems.length
        }),
        t("redeemMonitor.pass"),
        {
          confirmButtonText: t("redeemMonitor.confirm"),
          cancelButtonText: t("redeemMonitor.cancel"),
          type: "warning"
        }
      );
    } catch {
      // 用户取消
      return;
    }

    const { succeeded, failed } = await approveRecordsWithLimit(
      pendingItems,
      dataSource?.id
    );

    if (succeeded > 0 && failed === 0) {
      ElMessage.success(
        t("redeemMonitor.batchPassSuccess", { count: succeeded })
      );
    } else if (succeeded > 0 && failed > 0) {
      ElMessage.warning(
        t("redeemMonitor.batchPassPartial", { succeeded, failed })
      );
    } else if (failed > 0) {
      ElMessage.error(t("redeemMonitor.batchPassFailed"));
    }

    // 刷新当前列表（页码越界时 fetchRecordPage 会自动回到最后一页）
    fetchRecordPage();
  } catch (error: any) {
    ElMessage.error(error?.message || t("redeemMonitor.batchPassFailed"));
  } finally {
    batchPassing.value = false;
  }
};
</script>

<style scoped>
@media screen and (width <= 768px) {
  .exchange-history-card {
    padding: 16px 12px 12px;
  }

  .exchange-title {
    margin-bottom: 16px;
    font-size: 20px;
  }

  .history-sub-bar {
    padding: 12px 14px;
  }

  /* 筛选表单纵向堆叠 */
  .filter-bar {
    align-items: stretch;
    padding: 12px;
  }

  .filter-form {
    display: flex;
    flex-direction: column;
    gap: 12px;
    width: 100%;
    min-width: 0;
  }

  .filter-form :deep(.el-form-item) {
    display: flex;
    flex-direction: column;
    gap: 6px;
    align-items: stretch;
    width: 100%;
    margin-right: 0;
  }

  /* 窄屏标签紧凑左对齐，避免标签宽度把搜索框挤没 */
  .filter-form :deep(.el-form-item__label) {
    justify-content: flex-start;
    width: auto !important;
    padding: 0 0 2px;
    font-size: 13px;
    line-height: 1.4;
    color: #606266;
  }

  .filter-form :deep(.el-form-item__content) {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    width: 100%;
    margin-left: 0 !important;
  }

  .filter-form :deep(.el-input),
  .filter-form :deep(.el-select) {
    width: 100% !important;
    min-width: 0;
  }

  /* 查询/重置等分一行 */
  .filter-item-actions :deep(.el-form-item__content) {
    flex-wrap: nowrap;
  }

  .filter-form :deep(.el-button) {
    flex: 1;
    min-width: 0;
    margin-left: 0;
  }

  /* 右侧批量操作区换行适配 */
  .filter-actions {
    width: 100%;
  }

  .filter-actions :deep(.el-space) {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .filter-actions :deep(.el-space__item) {
    flex: 1;
  }

  /* 分页区域换行居中，避免横向撑破 */
  .flex.justify-end {
    flex-wrap: wrap;
    gap: 8px;
    justify-content: center;
    overflow-x: auto;
  }

  .flex.justify-end :deep(.el-pagination) {
    flex-wrap: wrap;
    justify-content: center;
  }
}

/*
 * 中等宽度（侧边栏展开等）：筛选项按比例收缩，
 * 避免固定 240px 把搜索框/状态下拉挤成半截或撑出工具栏。
 * ≤768px 由上方媒体查询接管为纵向单列。
 */
@media screen and (width > 768px) {
  .filter-form {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;
  }

  .filter-form .filter-item {
    flex: 1 1 180px;
    min-width: 0;
    max-width: 280px;
    margin-right: 0;
  }

  .filter-form .filter-item :deep(.el-form-item__label) {
    flex: 0 0 auto;
    padding-right: 8px;
    white-space: nowrap;
  }

  .filter-form .filter-item :deep(.el-form-item__content) {
    flex: 1 1 auto;
    min-width: 0;
  }

  .filter-form .filter-item :deep(.el-input),
  .filter-form .filter-item :deep(.el-select) {
    width: 100% !important;
    min-width: 0;
  }

  .filter-form .filter-item-actions {
    flex: 0 0 auto;
    max-width: none;
    margin-right: 0;
  }
}

@media screen and (width <= 768px) {
  .my-site-bar {
    display: flex;
    width: 100%;
    padding: 6px 10px;
    border-radius: 14px;
  }

  .my-site-select {
    flex: 1;
    width: auto;
    min-width: 0;
  }
}

.exchange-history-card {
  padding: 32px 32px 24px;
  background: #fff;
  border-radius: 16px;
  box-shadow: 0 2px 8px 0 #e5e6eb;
}

.exchange-title {
  margin-bottom: 24px;
  font-size: 28px;
  font-weight: bold;
}

/* 说明条 */
.history-sub-bar {
  display: flex;
  align-items: center;
  padding: 14px 18px;
  margin-bottom: 20px;
  background: #f7f8fa;
  border-radius: 10px;
}

.bar-tip {
  font-size: 14px;
  line-height: 1.6;
  color: #606266;
}

/* 当前基地 / 基地切换 */
.my-site-bar {
  display: inline-flex;
  gap: 10px;
  align-items: center;
  padding: 5px 8px 5px 12px;
  margin-bottom: 16px;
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

/* 筛选 + 批量操作 工具栏 */
.filter-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: center;
  justify-content: space-between;
  padding: 16px 18px;
  margin-bottom: 20px;
  background: #fafbfc;
  border: 1px solid #f0f1f3;
  border-radius: 12px;
}

.filter-form {
  flex: 1;
  min-width: 320px;
}

.filter-form :deep(.el-form-item) {
  margin-bottom: 0;
}

.filter-actions {
  flex-shrink: 0;
}

/* 员工列：头像 + 姓名 + 积分 */
.item-cell {
  display: flex;
  gap: 12px;
  align-items: center;
}

.user-info {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.user-name {
  font-size: 14px;
  font-weight: 600;
  color: #303133;
}

.user-points {
  display: flex;
  gap: 5px;
  align-items: center;
  font-size: 11px;
}

.points-item {
  display: inline-flex;
  gap: 3px;
  align-items: center;
}

.points-long {
  font-weight: 600;
  color: #e6a23c;
}

.points-redeem {
  font-weight: 600;
  color: #67c23a;
}

.points-sep {
  color: #c0c4cc;
}

.dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.dot-long {
  background: #e6a23c;
}

.dot-redeem {
  background: #67c23a;
}

/* 状态徽章 */
.status-pill {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  padding: 3px 10px;
  font-size: 12px;
  font-weight: 500;
  line-height: 1.4;
  border-radius: 999px;
}

.status-approved {
  color: #16a34a;
  background: #dcfce7;
}

.status-pending {
  color: #d97706;
  background: #ffedd5;
}

/* 操作按钮 */
.op-actions {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: center;
}

.btn-action {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  justify-content: center;
  height: 26px;
  padding: 0 10px;
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  border: 1px solid transparent;
  border-radius: 6px;
  transition:
    background 0.15s,
    color 0.15s,
    box-shadow 0.15s,
    transform 0.15s;
}

.btn-action:hover {
  transform: translateY(-1px);
}

.btn-pass {
  color: #fff;
  background: #059669;
  border-color: #059669;
}

.btn-pass:hover {
  background: #047857;
  border-color: #047857;
  box-shadow: 0 2px 6px rgb(5 150 105 / 40%);
}

.btn-reject {
  color: #fff;
  background: #dc2626;
  border-color: #dc2626;
}

.btn-reject:hover {
  background: #b91c1c;
  border-color: #b91c1c;
  box-shadow: 0 2px 6px rgb(220 38 38 / 40%);
}

.exchange-table {
  width: 100%;
  font-size: 14px;
}

/* 紧凑行高与单元格内边距 */
.exchange-table :deep(th.el-table__cell),
.exchange-table :deep(td.el-table__cell) {
  padding: 7px 0;
}

.exchange-table :deep(.el-table__row) {
  height: 52px;
}

.exchange-header th {
  font-size: 15px;
  font-weight: bold !important;
  background: #fff !important;
}

.no-border-table ::v-deep .el-table__cell,
.no-border-table ::v-deep th,
.no-border-table ::v-deep td {
  border-right: none !important;
  border-bottom: none !important;
}

.no-border-table ::v-deep tr {
  background: #fff;
}

/* ===== 移动端适配 ===== */
</style>
