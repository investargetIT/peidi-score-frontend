<template>
  <el-card class="exchange-history-card">
    <div class="exchange-title">{{ t("redeemManage.goodsTitle") }}</div>

    <!-- 说明条：与兑换历史保持一致 -->
    <div class="history-sub-bar">
      <div class="bar-tip">{{ t("redeemManage.goodsTip") }}</div>
    </div>

    <!-- 筛选 + 操作工具栏 -->
    <div class="filter-bar">
      <el-form :model="searchForm" inline class="filter-form">
        <el-form-item class="filter-item" :label="t('redeemManage.title')">
          <el-input
            v-model="searchForm.keyword"
            clearable
            :placeholder="t('redeemManage.titlePlaceholder')"
            @keyup.enter="handleSearch"
          />
        </el-form-item>
        <el-form-item class="filter-item" :label="t('redeemManage.category')">
          <el-input
            v-model="searchForm.category"
            clearable
            :placeholder="t('redeemManage.categoryPlaceholder')"
            @keyup.enter="handleSearch"
          />
        </el-form-item>
        <el-form-item class="filter-item" :label="t('redeemManage.baseSite')">
          <el-select
            v-model="searchForm.dataSource"
            disabled
            :placeholder="t('redeemManage.baseSitePlaceholder')"
            style="width: 100%"
          >
            <el-option
              v-for="site in siteList"
              :key="site.id"
              :label="site.siteName"
              :value="Number(site.id)"
            />
          </el-select>
        </el-form-item>
        <el-form-item class="filter-item filter-item-actions">
          <el-button type="primary" :icon="Search" @click="handleSearch">
            {{ t("redeemManage.query") }}
          </el-button>
          <el-button :icon="RefreshLeft" @click="handleReset">
            {{ t("redeemManage.reset") }}
          </el-button>
        </el-form-item>
      </el-form>

      <div class="filter-actions">
        <el-button :icon="Refresh" :loading="loading" @click="fetchGoods">
          {{ t("redeemManage.refresh") }}
        </el-button>
        <el-button type="primary" :icon="Plus" @click="openCreate">
          {{ t("redeemManage.addGoods") }}
        </el-button>
      </div>
    </div>

    <el-table
      v-loading="loading"
      :data="goodsList"
      row-key="id"
      class="exchange-table no-border-table"
      header-row-class-name="exchange-header"
    >
      <template #empty>
        <div class="empty-tip">{{ t("redeemManage.noGoods") }}</div>
      </template>
      <el-table-column :label="t('redeemManage.image')" width="96">
        <template #default="scope">
          <el-image
            class="goods-img"
            :src="imgUrl(scope.row.imageUrl)"
            fit="cover"
            :preview-src-list="
              scope.row.imageUrl ? [imgUrl(scope.row.imageUrl)] : []
            "
            preview-teleported
          />
        </template>
      </el-table-column>
      <el-table-column
        prop="title"
        :label="t('redeemManage.title')"
        min-width="180"
      />
      <el-table-column
        prop="category"
        :label="t('redeemManage.category')"
        width="120"
      />
      <el-table-column
        :label="t('redeemManage.baseSite')"
        min-width="180"
        show-overflow-tooltip
      >
        <template #default="scope">
          {{ siteName(scope.row.dataSource) }}
        </template>
      </el-table-column>
      <el-table-column :label="t('redeemManage.pointsChange')" width="120">
        <template #default="scope">
          <span class="points">{{ Math.abs(scope.row.pointsChange) }}</span>
        </template>
      </el-table-column>
      <el-table-column :label="t('redeemManage.redeemTime')" min-width="240">
        <template #default="scope">
          {{ timeText(scope.row.startTime) }} ~
          {{ timeText(scope.row.endTime) }}
        </template>
      </el-table-column>
      <el-table-column
        :label="t('redeemManage.stock')"
        width="110"
        align="center"
      >
        <template #default="scope">
          {{ stockText(scope.row) }}
        </template>
      </el-table-column>
      <el-table-column
        :label="t('redeemManage.status')"
        width="110"
        align="center"
      >
        <template #default="scope">
          <el-tag
            :type="scope.row.isActive === false ? 'info' : 'success'"
            effect="plain"
            round
          >
            {{
              scope.row.isActive === false
                ? t("redeemManage.offShelf")
                : t("redeemManage.onShelf")
            }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column
        :label="t('redeemManage.operation')"
        width="130"
        align="center"
      >
        <template #default="scope">
          <div class="op-actions">
            <el-tooltip :content="t('redeemManage.edit')" placement="top">
              <el-button
                link
                type="primary"
                :icon="Edit"
                @click="openEdit(scope.row)"
              />
            </el-tooltip>
            <el-tooltip
              :content="
                scope.row.isActive === false
                  ? t('redeemManage.putOn')
                  : t('redeemManage.putOff')
              "
              placement="top"
            >
              <el-button
                link
                :type="scope.row.isActive === false ? 'success' : 'danger'"
                :icon="scope.row.isActive === false ? Top : Bottom"
                @click="toggleStatus(scope.row)"
              />
            </el-tooltip>
          </div>
        </template>
      </el-table-column>
    </el-table>

    <div class="pagination-bar">
      <el-pagination
        v-model:current-page="pagination.pageNo"
        v-model:page-size="pagination.pageSize"
        :page-sizes="[10, 20, 50, 100]"
        :total="pagination.total"
        background
        layout="total, sizes, prev, pager, next, jumper"
        @size-change="handleSizeChange"
        @current-change="fetchGoods"
      />
    </div>

    <!-- 新增 / 编辑弹窗 -->
    <el-dialog
      v-model="dialogVisible"
      :title="isEdit ? t('redeemManage.editGoods') : t('redeemManage.addGoods')"
      width="min(92vw, 640px)"
      destroy-on-close
    >
      <el-form :model="form" label-width="110px" class="goods-form">
        <el-form-item :label="t('redeemManage.title')" required>
          <el-input
            v-model="form.title"
            :placeholder="t('redeemManage.titlePlaceholder')"
            maxlength="60"
          />
        </el-form-item>
        <el-form-item :label="t('redeemManage.category')">
          <el-input
            v-model="form.category"
            :placeholder="t('redeemManage.categoryPlaceholder')"
            maxlength="30"
          />
        </el-form-item>
        <el-form-item :label="t('redeemManage.baseSite')" required>
          <!-- 基地固定为登录账号所属基地：不允许跨基地维护商品 -->
          <el-select
            v-model="form.dataSource"
            disabled
            :placeholder="t('redeemManage.baseSitePlaceholder')"
            style="width: 100%"
          >
            <el-option
              v-for="site in siteList"
              :key="site.id"
              :label="site.siteName"
              :value="Number(site.id)"
            />
          </el-select>
        </el-form-item>
        <el-form-item :label="t('redeemManage.pointsChange')" required>
          <el-input-number
            v-model="form.pointsChange"
            :min="1"
            :step="10"
            :precision="0"
            controls-position="right"
          />
        </el-form-item>
        <el-form-item :label="t('redeemManage.stock')">
          <div class="stock-field">
            <el-input-number
              v-model="form.cnt"
              :min="-1"
              :step="1"
              :precision="0"
              controls-position="right"
              :placeholder="t('redeemManage.stockPlaceholder')"
            />
            <div class="goods-tip small">
              {{
                isEdit
                  ? t("redeemManage.stockTipEdit")
                  : t("redeemManage.stockTipCreate")
              }}
              <div v-if="isEdit && currentStockText">
                {{ t("redeemManage.currentStock") }}：{{ currentStockText }}
              </div>
            </div>
          </div>
        </el-form-item>
        <el-form-item :label="t('redeemManage.startTime')">
          <el-date-picker
            v-model="form.startTime"
            type="datetime"
            value-format="YYYY-MM-DD HH:mm:ss"
            :placeholder="t('redeemManage.timePlaceholder')"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item :label="t('redeemManage.endTime')">
          <el-date-picker
            v-model="form.endTime"
            type="datetime"
            value-format="YYYY-MM-DD HH:mm:ss"
            :placeholder="t('redeemManage.timePlaceholder')"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item :label="t('redeemManage.image')">
          <div class="image-upload">
            <el-image
              v-if="previewSrc"
              :src="previewSrc"
              class="goods-img-lg"
              fit="cover"
            />
            <div class="image-upload-actions">
              <el-upload
                :auto-upload="false"
                :show-file-list="false"
                accept="image/*"
                :on-change="handleFileChange"
              >
                <el-button size="small">
                  {{ t("redeemManage.uploadImage") }}
                </el-button>
              </el-upload>
              <div v-if="imageFile" class="file-name">
                {{ imageFile.name }}
              </div>
              <div class="goods-tip small">
                {{ t("redeemManage.imageTip") }}
              </div>
            </div>
          </div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">
          {{ t("redeemManage.cancel") }}
        </el-button>
        <el-button type="primary" :loading="submitting" @click="submit">
          {{ t("redeemManage.save") }}
        </el-button>
      </template>
    </el-dialog>
  </el-card>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import {
  Edit,
  Plus,
  Refresh,
  RefreshLeft,
  Search,
  Top,
  Bottom
} from "@element-plus/icons-vue";
import { useI18n } from "vue-i18n";
import dayjs from "dayjs";
import {
  getExchangeList,
  createRedeemGoods,
  updateRedeemGoods,
  updateRedeemStatus
} from "@/api/pmApi";
import { fetchSiteList, resolveUserSite } from "@/utils/site";

const { t } = useI18n();

const IMAGE_BASE_URL =
  "https://api.peidigroup.cn/ui/common/download?objectName=";

const goodsList = ref<any[]>([]);
const loading = ref(false);

// 基地枚举（GET /user/site）：[{ id, siteName }]，id 即商品 dataSource
const siteList = ref<Array<{ id: string; siteName: string }>>([]);

// 当前登录账号所属基地：列表与新增/编辑都锁定在该基地，不允许跨基地维护
const mySite = ref<{ id: string; siteName: string } | null>(null);

// dataSource（基地 id）→ 基地名称
const siteName = (id?: number | string | null) => {
  if (id == null || id === "") return "-";
  const hit = siteList.value.find(item => String(item.id) === String(id));
  return hit?.siteName || String(id);
};

const loadSiteContext = async () => {
  const [sites, site] = await Promise.all([fetchSiteList(), resolveUserSite()]);
  siteList.value = sites;
  mySite.value = site;
  // 默认（且固定）筛选为登录账号所在基地
  searchForm.dataSource = site ? Number(site.id) : null;
  if (!site) {
    ElMessage.warning(t("redeemManage.siteNotFound"));
  }
};

// 分页（记住用户选择的每页条数，默认 10）
const PAGE_SIZE_KEY = "redeemGoodsPageSize";
const savedPageSize = Number(localStorage.getItem(PAGE_SIZE_KEY));
const pagination = reactive({
  total: 0,
  pageNo: 1,
  pageSize: savedPageSize > 0 ? savedPageSize : 10
});

// 搜索条件
const searchForm = reactive({
  keyword: "",
  category: "",
  dataSource: null as number | null
});

const dialogVisible = ref(false);
const isEdit = ref(false);
const submitting = ref(false);
const imageFile = ref<File | null>(null);
const filePreview = ref("");
const existingImageUrl = ref("");
// 编辑时展示的当前库存（不预填到输入框，留空=不修改）
const currentStock = ref<number | null | undefined>(null);

const form = reactive({
  id: null as number | null,
  title: "",
  category: "",
  pointsChange: 1 as number | null,
  dataSource: null as number | null,
  cnt: null as number | null,
  startTime: "",
  endTime: ""
});

// 新增/编辑商品的基地固定为登录账号所属基地（见 loadSiteContext）

// 图片地址：后端可能直接返回带签名的完整 URL，http(s) 开头原样使用
const imgUrl = (path?: string) => {
  if (!path) return "";
  if (/^https?:\/\//i.test(path)) return path;
  return `${IMAGE_BASE_URL}${encodeURIComponent(path)}`;
};

const timeText = (time?: string) => {
  if (!time) return t("redeemManage.unlimited");
  return dayjs(time).format("YYYY-MM-DD HH:mm");
};

// 库存展示：后端返回 soldOut / cnt。soldOut=cnt<=0；cnt 为 null/负数=不限
const stockText = (item: any) => {
  if (item?.soldOut) return t("redeemManage.soldOut");
  const v = item?.cnt;
  if (v == null || Number(v) < 0) return t("redeemManage.unlimited");
  if (Number(v) === 0) return t("redeemManage.soldOut");
  return String(v);
};

const currentStockText = computed(() => {
  if (currentStock.value == null) return "";
  return stockText({ cnt: currentStock.value });
});

const previewSrc = computed(() => {
  if (filePreview.value) return filePreview.value;
  return existingImageUrl.value ? imgUrl(existingImageUrl.value) : "";
});

// 组装查询参数：始终带登录账号所属基地，服务端只返回本基地商品
const buildParams = () => {
  const params: any = {
    pageNo: pagination.pageNo,
    pageSize: pagination.pageSize
  };
  if (searchForm.keyword) params.keyword = searchForm.keyword.trim();
  if (searchForm.category) params.category = searchForm.category.trim();
  const siteId = mySite.value?.id ?? searchForm.dataSource;
  if (siteId != null && siteId !== "") params.dataSource = Number(siteId);
  return params;
};

const fetchGoods = () => {
  // 未拿到登录账号所属基地：不请求全量，避免把其他基地商品展示出来
  if (!mySite.value) {
    goodsList.value = [];
    pagination.total = 0;
    return;
  }
  loading.value = true;
  getExchangeList(buildParams())
    .then((res: any) => {
      if (res.code === 200) {
        const records: any[] = res.data?.records || [];
        const siteId = String(mySite.value.id);
        // 兜底：服务端 dataSource 过滤失效时，仍只保留本基地商品
        goodsList.value = records.filter(
          (item: any) => String(item.dataSource) === siteId
        );
        // 服务端已按基地过滤 → 用它给的 total 才能正确翻页；若被客户端剔除过，退回当前页条数
        pagination.total =
          records.length === goodsList.value.length
            ? res.data?.total || 0
            : goodsList.value.length;
      } else {
        ElMessage.error(res.msg || t("redeemManage.fetchGoodsFailed"));
      }
    })
    .catch((err: any) => {
      ElMessage.error(err.message || t("redeemManage.fetchGoodsFailed"));
    })
    .finally(() => {
      loading.value = false;
    });
};

// 查询 / 重置
const handleSearch = () => {
  pagination.pageNo = 1;
  fetchGoods();
};
const handleReset = () => {
  searchForm.keyword = "";
  searchForm.category = "";
  // 基地筛选不可改，重置时保持登录账号所属基地
  searchForm.dataSource = mySite.value ? Number(mySite.value.id) : null;
  pagination.pageNo = 1;
  fetchGoods();
};
// 切换每页条数（记住用户选择）
const handleSizeChange = () => {
  localStorage.setItem(PAGE_SIZE_KEY, String(pagination.pageSize));
  pagination.pageNo = 1;
  fetchGoods();
};

const clearFilePreview = () => {
  if (filePreview.value) URL.revokeObjectURL(filePreview.value);
  filePreview.value = "";
  imageFile.value = null;
};

const resetForm = () => {
  form.id = null;
  form.title = "";
  form.category = "";
  form.pointsChange = 1;
  form.dataSource = mySite.value ? Number(mySite.value.id) : null;
  form.cnt = null;
  form.startTime = "";
  form.endTime = "";
  existingImageUrl.value = "";
  currentStock.value = null;
  clearFilePreview();
};

const openCreate = () => {
  isEdit.value = false;
  resetForm();
  // 新增默认库存 0（已售罄），按需修改
  form.cnt = 0;
  dialogVisible.value = true;
};

const openEdit = (row: any) => {
  isEdit.value = true;
  resetForm();
  form.id = row.id;
  form.title = row.title || "";
  form.category = row.category || "";
  form.pointsChange = Math.abs(Number(row.pointsChange) || 0) || 1;
  // 基地固定为登录账号所属基地；列表已按基地过滤，这里不再回填其他基地
  form.dataSource = mySite.value
    ? Number(mySite.value.id)
    : row.dataSource != null
      ? Number(row.dataSource)
      : null;
  form.startTime = row.startTime || "";
  form.endTime = row.endTime || "";
  // 不回填签名 URL 到路径输入，编辑时不改图片则让后端沿用原图
  existingImageUrl.value = row.imageUrl || "";
  // 当前库存仅作展示提示，编辑框留空表示不修改
  currentStock.value = row.cnt ?? null;
  dialogVisible.value = true;
};

const handleFileChange = (uploadFile: any) => {
  const raw: File | undefined = uploadFile?.raw;
  if (!raw) return;
  clearFilePreview();
  imageFile.value = raw;
  filePreview.value = URL.createObjectURL(raw);
};

const submit = () => {
  if (!form.title?.trim()) {
    ElMessage.warning(t("redeemManage.titleRequired"));
    return;
  }
  if (form.dataSource == null) {
    ElMessage.warning(t("redeemManage.baseSiteRequired"));
    return;
  }
  if (!form.pointsChange || form.pointsChange <= 0) {
    ElMessage.warning(t("redeemManage.pointsPositive"));
    return;
  }
  if (!isEdit.value && !imageFile.value) {
    ElMessage.warning(t("redeemManage.imageRequired"));
    return;
  }
  if (
    form.startTime &&
    form.endTime &&
    dayjs(form.endTime).isBefore(dayjs(form.startTime))
  ) {
    ElMessage.warning(t("redeemManage.timeInvalid"));
    return;
  }
  if (form.cnt != null && Number(form.cnt) < -1) {
    ElMessage.warning(t("redeemManage.stockInvalid"));
    return;
  }

  // 文档：pointsChange 传正数，服务端自动取负
  const requestData: any = {
    title: form.title.trim(),
    pointsChange: Number(form.pointsChange)
  };
  if (form.category) requestData.category = form.category;
  if (form.dataSource != null) requestData.dataSource = Number(form.dataSource);
  // 库存 cnt：null/空 不传（新增=不限，编辑=不修改）；-1=不限；0=售罄；>0=限量
  if (form.cnt != null) requestData.cnt = Number(form.cnt);

  if (isEdit.value) {
    requestData.id = form.id;
    // 修改接口 startTime/endTime 不传会被清空，故显式传当前值（空传 null 表示不限）
    requestData.startTime = form.startTime || null;
    requestData.endTime = form.endTime || null;
  } else {
    if (form.startTime) requestData.startTime = form.startTime;
    if (form.endTime) requestData.endTime = form.endTime;
  }

  const fd = new FormData();
  fd.append("request", JSON.stringify(requestData));
  if (imageFile.value) fd.append("image", imageFile.value);

  submitting.value = true;
  const request = isEdit.value ? updateRedeemGoods(fd) : createRedeemGoods(fd);
  request
    .then((res: any) => {
      if (res.code === 200) {
        ElMessage.success(
          isEdit.value
            ? t("redeemManage.updateSuccess")
            : t("redeemManage.createSuccess")
        );
        dialogVisible.value = false;
        fetchGoods();
      } else {
        ElMessage.error(
          res.msg ||
            (isEdit.value
              ? t("redeemManage.updateFailed")
              : t("redeemManage.createFailed"))
        );
      }
    })
    .catch((err: any) => {
      ElMessage.error(
        err.message ||
          (isEdit.value
            ? t("redeemManage.updateFailed")
            : t("redeemManage.createFailed"))
      );
    })
    .finally(() => {
      submitting.value = false;
    });
};

const toggleStatus = (row: any) => {
  const nextActive = row.isActive === false; // 下架→上架；否则→下架
  ElMessageBox.confirm(
    nextActive
      ? t("redeemManage.confirmPutOn")
      : t("redeemManage.confirmPutOff"),
    t("redeemManage.confirm"),
    {
      confirmButtonText: t("redeemManage.confirm"),
      cancelButtonText: t("redeemManage.cancel"),
      type: "warning"
    }
  )
    .then(() => {
      updateRedeemStatus({ id: row.id, isActive: nextActive })
        .then((res: any) => {
          if (res.code === 200) {
            ElMessage.success(
              nextActive
                ? t("redeemManage.putOnSuccess")
                : t("redeemManage.putOffSuccess")
            );
            fetchGoods();
          } else {
            ElMessage.error(res.msg || t("redeemManage.statusChangeFailed"));
          }
        })
        .catch((err: any) => {
          ElMessage.error(err.message || t("redeemManage.statusChangeFailed"));
        });
    })
    .catch(() => {});
};

onMounted(async () => {
  // 先确定登录账号所属基地（列表与新增/编辑都锁定在该基地），再拉商品
  await loadSiteContext();
  fetchGoods();
});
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

  /* 窄屏时标签与输入框更紧凑，避免标签宽度把控件挤得很小 */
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
  .filter-form :deep(.el-input-number),
  .filter-form :deep(.el-select) {
    width: 100% !important;
    min-width: 0;
  }

  /* 查询/重置按钮等分一行，避免窄屏下错位 */
  .filter-item-actions :deep(.el-form-item__content) {
    flex-wrap: nowrap;
  }

  .filter-item-actions :deep(.el-button) {
    flex: 1 1 0;
    min-width: 0;
    margin-left: 0;
  }

  .filter-actions {
    flex-wrap: wrap;
    width: 100%;
  }

  .filter-actions :deep(.el-button) {
    flex: 1 1 0;
    min-width: 0;
    margin-left: 0;
  }

  .pagination-bar {
    justify-content: center;
    overflow-x: auto;
  }
}

/*
 * 筛选项自适应宽度：窄容器时控件自动收缩，不会出现固定 200/150/220px
 * 把下拉框挤成「半截」、或撑出工具栏（横向滚动条）的问题。
 * （≤768px 由下方媒体查询接管为纵向单列，故这里只作用于宽屏/中屏）
 */
@media screen and (width > 768px) {
  /* el-form--inline 默认是 block + inline-flex 项，改成 flex 才能让筛选项按比例收缩 */
  .filter-form {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;
  }

  .filter-form .filter-item {
    flex: 1 1 160px;
    min-width: 0;
    max-width: 240px;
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

  /* 基地名称较长：选中内容单行省略，下拉列表保持完整宽度展示 */
  .filter-form .filter-item :deep(.el-select__selected-item),
  .filter-form .filter-item :deep(.el-select__placeholder) {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .filter-form .filter-item-actions {
    flex: 0 0 auto;
    max-width: none;
    margin-right: 0;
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

/* 工具栏 */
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

.filter-actions {
  display: flex;
  flex-shrink: 0;
  gap: 8px;
}

.filter-form {
  flex: 1;
  min-width: 320px;
}

.filter-form :deep(.el-form-item) {
  margin-bottom: 0;
}

.pagination-bar {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

.goods-tip {
  font-size: 13px;
  line-height: 1.6;
  color: #909399;
}

.goods-tip.small {
  font-size: 12px;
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

.no-border-table :deep(.el-table__cell),
.no-border-table :deep(th),
.no-border-table :deep(td) {
  border-right: none !important;
  border-bottom: none !important;
}

.no-border-table :deep(tr) {
  background: #fff;
}

/* 操作列 icon */
.op-actions {
  display: flex;
  gap: 10px;
  align-items: center;
  justify-content: center;
}

.goods-img {
  width: 56px;
  height: 56px;
  border-radius: 6px;
}

.goods-img-lg {
  width: 72px;
  height: 72px;
  border-radius: 8px;
}

.points {
  font-weight: 700;
  color: #0a0a0a;
}

.empty-tip {
  padding: 40px 0;
  font-size: 15px;
  color: #909399;
  text-align: center;
}

.image-upload {
  display: flex;
  gap: 16px;
  align-items: center;
}

.stock-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.image-upload-actions {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.file-name {
  font-size: 12px;
  color: #606266;
  word-break: break-all;
}
</style>
