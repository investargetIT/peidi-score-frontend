<template>
  <div class="esg-config">
    <!-- 页面头部 -->
    <div class="page-header">
      <div class="header-content">
        <div class="header-title">
          <div class="title-icon">
            <el-icon :size="32"><Tickets /></el-icon>
          </div>
          <div class="title-text">
            <h1>ESG 表单配置</h1>
            <p>管理各年度的表单模板配置</p>
          </div>
        </div>
        <div class="action-buttons">
          <el-button :icon="Back" @click="handleBack">
            <span>返回</span>
          </el-button>
          <el-button
            type="primary"
            :icon="Plus"
            @click="showAddYearDialog = true"
          >
            <span>添加年份</span>
          </el-button>
          <el-button
            type="info"
            :icon="Download"
            @click="exportAllConfig"
            v-if="formConfig.length > 0"
          >
            <span>导出全部</span>
          </el-button>
          <el-button type="success" :icon="Check" @click="saveConfig">
            <span>保存配置</span>
          </el-button>
        </div>
      </div>
    </div>

    <!-- 主内容区 -->
    <div class="main-content">
      <!-- 统计信息 -->
      <div class="stats-cards" v-if="formConfig.length > 0">
        <div class="stat-card">
          <div class="stat-icon stat-icon-primary">
            <el-icon><Tickets /></el-icon>
          </div>
          <div class="stat-content">
            <div class="stat-value">{{ formConfig.length }}</div>
            <div class="stat-label">已配置年份</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon stat-icon-success">
            <el-icon><Document /></el-icon>
          </div>
          <div class="stat-content">
            <div class="stat-value">{{ totalCards }}</div>
            <div class="stat-label">总卡片数</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon stat-icon-warning">
            <el-icon><List /></el-icon>
          </div>
          <div class="stat-content">
            <div class="stat-value">{{ totalFields }}</div>
            <div class="stat-label">总字段数</div>
          </div>
        </div>
      </div>

      <!-- 年份卡片列表 -->
      <div class="section-header">
        <h3>年度配置列表</h3>
      </div>

      <div class="years-grid">
        <!-- 年份卡片 -->
        <div
          v-for="yearConfig in formConfig"
          :key="yearConfig.year"
          class="year-card"
          @click="openYearDetail(yearConfig)"
        >
          <div class="year-card-gradient"></div>
          <div class="year-card-content">
            <div class="year-card-header">
              <div class="year-badge">{{ yearConfig.year }}</div>
              <div class="year-tag">年度配置</div>
            </div>
            <div class="year-card-stats">
              <div class="stat-item">
                <div class="stat-number">{{ yearConfig.tabs.length }}</div>
                <div class="stat-unit">TAB</div>
              </div>
              <div class="stat-divider"></div>
              <div class="stat-item">
                <div class="stat-number">{{ countCards(yearConfig) }}</div>
                <div class="stat-unit">卡片</div>
              </div>
              <div class="stat-divider"></div>
              <div class="stat-item">
                <div class="stat-number">{{ countFields(yearConfig) }}</div>
                <div class="stat-unit">字段</div>
              </div>
            </div>
            <div class="year-card-footer">
              <span class="enter-text">进入配置</span>
              <div class="card-actions">
                <el-button
                  type="primary"
                  size="small"
                  :icon="Download"
                  @click.stop="exportSingleConfig(yearConfig)"
                  circle
                />
              </div>
            </div>
          </div>
        </div>

        <!-- 添加年份卡片 -->
        <div class="year-card add-year-card" @click="showAddYearDialog = true">
          <div class="add-year-content">
            <div class="add-icon-wrapper">
              <el-icon class="add-icon"><Plus /></el-icon>
            </div>
            <div class="add-text">添加新年度</div>
            <div class="add-desc">创建新的年度配置</div>
          </div>
        </div>
      </div>

      <!-- 空状态 -->
      <div v-if="formConfig.length === 0" class="empty-state">
        <div class="empty-icon">
          <el-icon :size="80"><Tickets /></el-icon>
        </div>
        <h3>暂无年度配置</h3>
        <p>点击下方按钮开始创建第一个年度配置</p>
        <el-button
          type="primary"
          size="large"
          :icon="Plus"
          @click="showAddYearDialog = true"
        >
          创建年度配置
        </el-button>
      </div>
    </div>

    <!-- 添加年份对话框 -->
    <el-dialog v-model="showAddYearDialog" title="添加年份" width="500px">
      <el-form label-width="120px">
        <el-form-item label="选择年份">
          <el-date-picker
            v-model="newYearValue"
            type="year"
            placeholder="选择年份"
            format="YYYY"
            value-format="YYYY"
          />
        </el-form-item>
        <el-form-item label="复制配置（可选）">
          <el-select
            v-model="copyFromYear"
            placeholder="选择要复制的年份"
            clearable
            style="width: 100%"
          >
            <el-option
              v-for="yearConfig in formConfig"
              :key="yearConfig.year"
              :label="yearConfig.year + ' 年'"
              :value="yearConfig.year"
            />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showAddYearDialog = false">取消</el-button>
        <el-button type="primary" @click="confirmAddYear">确认添加</el-button>
      </template>
    </el-dialog>

    <!-- 年份详情对话框 -->
    <el-dialog
      v-model="showYearDetailDialog"
      :title="
        currentYearConfig ? currentYearConfig.year + ' 年配置' : '年份配置'
      "
      width="90%"
      :fullscreen="isFullscreen"
      class="year-detail-dialog"
    >
      <template #header>
        <div class="year-detail-header">
          <span>{{
            currentYearConfig ? currentYearConfig.year + " 年配置" : "年份配置"
          }}</span>
          <div class="year-detail-header-actions">
            <el-button
              size="small"
              @click="isFullscreen = !isFullscreen"
              :icon="isFullscreen ? Aim : FullScreen"
            />
            <el-button
              size="small"
              type="primary"
              :icon="Plus"
              @click="addTab(currentYearConfig)"
              title="添加TAB"
            />
            <el-button
              size="small"
              type="danger"
              :icon="Delete"
              @click="deleteYear(currentYearConfig.year)"
              title="删除年份"
            />
          </div>
        </div>
      </template>

      <div v-if="currentYearConfig" class="year-detail-content">
        <!-- TAB 卡片网格 -->
        <div ref="tabsGridRef" class="tabs-grid">
          <div
            v-for="tab in currentYearConfig.tabs"
            :key="tab.tabId"
            class="tab-card"
            :data-tab-id="tab.tabId"
          >
            <div class="tab-card-header">
              <div class="tab-card-title">
                <el-input
                  v-model="tab.tabName"
                  placeholder="TAB名称"
                  class="tab-title-input"
                  size="small"
                />
              </div>
              <div class="tab-card-actions">
                <el-button
                  size="small"
                  type="info"
                  :icon="Upload"
                  @click="triggerTabImport(tab)"
                  title="导入JSON"
                />
                <el-button
                  size="small"
                  type="warning"
                  :icon="Download"
                  @click="exportTabConfig(tab)"
                  title="导出JSON"
                />
                <el-button
                  size="small"
                  type="primary"
                  :icon="Plus"
                  @click="addCard(tab)"
                  title="添加卡片"
                />
                <el-button
                  size="small"
                  type="success"
                  :icon="FolderOpened"
                  @click="openExchangeDialog(tab)"
                  title="栏目资料配置"
                />
                <el-button
                  size="small"
                  type="danger"
                  :icon="Delete"
                  @click="deleteTab(currentYearConfig, tab.tabId)"
                  title="删除TAB"
                />
              </div>
            </div>

            <!-- 填写人（TAB 级别，公司概况/公司治理等）：点击打开公用单例弹窗选择 -->
            <div class="tab-writers-row">
              <span class="writers-label">
                <el-icon><UserFilled /></el-icon>填写人
              </span>
              <div class="writers-display" @click="openWriterDialog(tab)">
                <template v-if="tab.writers && tab.writers.length">
                  <el-tag
                    v-for="id in tab.writers.slice(0, 4)"
                    :key="id"
                    size="small"
                    type="info"
                    class="writer-tag"
                    >{{ getUserName(id) }}</el-tag
                  >
                  <span v-if="tab.writers.length > 4" class="writers-more"
                    >+{{ tab.writers.length - 4 }}</span
                  >
                </template>
                <span v-else class="writers-placeholder">未设置，点击选择</span>
              </div>
              <el-button
                size="small"
                type="primary"
                :icon="Edit"
                @click="openWriterDialog(tab)"
              >
                选择
              </el-button>
            </div>

            <!-- 卡片列表 -->
            <div
              :ref="el => setCardsListRef(tab.tabId, el)"
              class="cards-list"
              :data-tab-id="tab.tabId"
            >
              <div
                v-for="card in tab.cards"
                :key="card.cardId"
                class="mini-card"
                :data-card-id="card.cardId"
                @click="openCardDetail(card, tab)"
              >
                <div class="mini-card-content">
                  <div class="mini-card-left">
                    <div class="mini-card-name">
                      {{ card.cardName || "未命名卡片" }}
                    </div>
                    <div v-if="card.cardDescription" class="mini-card-desc">
                      {{ card.cardDescription }}
                    </div>
                  </div>
                  <div class="mini-card-right">
                    <span class="field-count-badge"
                      >{{ card.fields.length }}字段</span
                    >
                    <div class="mini-card-actions" @click.stop>
                      <el-button
                        size="small"
                        type="danger"
                        :icon="Delete"
                        @click="deleteCard(tab, card.cardId)"
                        title="删除卡片"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- 添加 TAB 按钮 -->
          <div class="add-tab-card" @click="addTab(currentYearConfig)">
            <el-icon class="add-icon"><Plus /></el-icon>
            <span>添加 TAB</span>
          </div>
        </div>

        <!-- 空状态 -->
        <el-empty
          v-if="!currentYearConfig.tabs.length"
          description="暂无 TAB，点击下方或右上角添加"
        />
      </div>
    </el-dialog>

    <!-- JSON 导入弹窗 -->
    <el-dialog
      v-model="showJsonImportDialog"
      :title="importDialogTitle"
      width="700px"
    >
      <el-tabs v-model="importType">
        <el-tab-pane label="粘贴/手写" name="paste">
          <el-input
            v-model="importJsonContent"
            type="textarea"
            :rows="18"
            placeholder="请在此处粘贴 JSON 内容，或直接手写"
          />
        </el-tab-pane>
        <el-tab-pane label="上传文件" name="file">
          <el-upload
            ref="uploadRef"
            class="upload-demo"
            drag
            accept=".json"
            :auto-upload="false"
            :on-change="handleFileChange"
            :show-file-list="false"
          >
            <el-icon class="el-icon--upload"><upload-filled /></el-icon>
            <div class="el-upload__text">
              将 JSON 文件拖到此处，或 <em>点击上传</em>
            </div>
            <template #tip>
              <div class="el-upload__tip">只能上传 .json 文件</div>
            </template>
          </el-upload>
        </el-tab-pane>
      </el-tabs>
      <template #footer>
        <el-button @click="showJsonImportDialog = false">取消</el-button>
        <el-button type="primary" @click="confirmJsonImport">确定</el-button>
      </template>
    </el-dialog>

    <!-- 卡片详情弹窗 -->
    <el-dialog
      v-model="showCardDetailDialog"
      :title="currentCard ? '编辑卡片' : '卡片'"
      width="80%"
      class="card-detail-dialog"
    >
      <div v-if="currentCard" class="card-detail-content">
        <el-form label-width="100px">
          <el-form-item label="卡片名称">
            <el-input v-model="currentCard.cardName" placeholder="卡片名称" />
          </el-form-item>
          <el-form-item label="卡片描述">
            <el-input
              v-model="currentCard.cardDescription"
              type="textarea"
              placeholder="卡片描述"
              autosize
            />
          </el-form-item>
        </el-form>

        <el-divider>字段配置</el-divider>

        <div class="add-field-wrapper">
          <el-button type="primary" :icon="Plus" @click="addField(currentCard)"
            >添加字段</el-button
          >
          <el-button type="info" :icon="Upload" @click="triggerCardImport"
            >导入 JSON</el-button
          >
          <el-button type="warning" :icon="Download" @click="exportCardConfig"
            >导出 JSON</el-button
          >
        </div>

        <div class="fields-editor">
          <div
            v-for="field in currentCard.fields"
            :key="field.fieldId"
            class="field-editor"
          >
            <div class="field-editor-header">
              <el-input
                v-model="field.label"
                placeholder="字段标签"
                size="small"
                class="field-label-input"
              />
              <el-select v-model="field.type" size="small" style="width: 120px">
                <el-option label="文本" value="text" />
                <el-option label="文件" value="file" />
                <el-option label="混合" value="mixed" />
              </el-select>
              <el-button
                size="small"
                type="danger"
                :icon="Delete"
                @click="deleteField(currentCard, field.fieldId)"
                title="删除字段"
              />
            </div>
            <div class="field-editor-body">
              <el-input
                v-model="field.description"
                placeholder="字段描述"
                size="small"
                class="field-desc-input"
              />
              <el-input
                v-model="field.example"
                placeholder="示例"
                size="small"
                class="field-example-input"
              />
            </div>
            <!-- 混合类型的子控件 -->
            <div v-if="field.type === 'mixed'" class="controls-editor">
              <el-divider content-position="left" style="margin: 10px 0"
                >子控件</el-divider
              >
              <div class="add-control-wrapper">
                <el-button
                  size="small"
                  type="primary"
                  :icon="Plus"
                  @click="addControlToField(field)"
                  >添加子控件</el-button
                >
              </div>
              <div
                v-for="(control, ctrlIndex) in field.controls || []"
                :key="ctrlIndex"
                class="control-editor"
              >
                <div class="control-editor-header">
                  <el-input
                    v-model="control.label"
                    placeholder="控件标签"
                    size="small"
                    class="control-label"
                  />
                  <el-button
                    size="small"
                    type="danger"
                    :icon="Delete"
                    @click="removeControlFromField(field, ctrlIndex)"
                    title="删除子控件"
                  />
                </div>
                <div class="control-editor-body">
                  <el-select
                    v-model="control.controlType"
                    size="small"
                    style="width: 120px"
                  >
                    <el-option label="下拉框" value="select" />
                    <el-option label="输入框" value="input" />
                  </el-select>
                  <template v-if="control.controlType === 'input'">
                    <el-select
                      v-model="control.inputType"
                      size="small"
                      style="width: 100px"
                    >
                      <el-option label="文本" value="text" />
                      <el-option label="数字" value="number" />
                    </el-select>
                    <el-input
                      v-model="control.suffix"
                      placeholder="后缀"
                      size="small"
                      style="width: 80px"
                    />
                  </template>
                  <template v-if="control.controlType === 'select'">
                    <div class="options-editor">
                      <el-tag
                        v-for="(opt, optIdx) in control.options || []"
                        :key="optIdx"
                        closable
                        @close="removeOptionFromControl(control, optIdx)"
                      >
                        {{ opt }}
                      </el-tag>
                      <el-input
                        v-model="control._tempOption"
                        placeholder="添加选项"
                        size="small"
                        style="width: 150px"
                      />
                      <el-button
                        size="small"
                        @click="addOptionToControl(control)"
                        >添加</el-button
                      >
                    </div>
                  </template>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </el-dialog>

    <!-- 公用填写人选择弹窗（单例：整个页面只挂载一个） -->
    <el-dialog
      v-model="showWriterDialog"
      title="选择填写人"
      width="820px"
      class="writer-select-dialog"
      append-to-body
      @closed="handleWriterDialogClosed"
    >
      <div class="writer-dialog-columns">
        <!-- 左栏：搜索 + 勾选 -->
        <div class="writer-col writer-col-left">
          <div class="writer-col-header">
            <span class="writer-col-title">可选用户</span>
            <el-button
              size="small"
              type="primary"
              plain
              @click="selectAllCurrent"
              >全选当前</el-button
            >
          </div>
          <el-input
            v-model="writerKeyword"
            placeholder="搜索姓名 / 公司"
            clearable
            :prefix-icon="Search"
            class="writer-search"
          />
          <el-checkbox-group v-model="tempWriters" class="writer-list">
            <el-scrollbar height="360px">
              <el-checkbox
                v-for="user in displayedWriterOptions"
                :key="user.userId"
                :value="user.userId"
                class="writer-item"
              >
                <span class="writer-item-name">{{ user.fullName }}</span>
                <span v-if="user.site" class="writer-item-site">{{
                  user.site
                }}</span>
              </el-checkbox>
              <el-empty
                v-if="!filteredWriterOptions.length"
                description="无匹配用户"
                :image-size="80"
              />
              <div
                v-else-if="filteredWriterOptions.length > displayLimit"
                class="writer-list-more-tip"
              >
                仅显示前 {{ displayLimit }} 条，共
                {{ filteredWriterOptions.length }} 条，请输入关键字缩小范围
              </div>
            </el-scrollbar>
          </el-checkbox-group>
        </div>

        <!-- 右栏：已选列表 + 删除 -->
        <div class="writer-col writer-col-right">
          <div class="writer-col-header">
            <span class="writer-col-title"
              >已选 {{ tempWriters.length }} 人</span
            >
            <el-button
              size="small"
              type="danger"
              plain
              :disabled="!tempWriters.length"
              @click="tempWriters = []"
              >清空</el-button
            >
          </div>
          <el-scrollbar height="404px" class="writer-selected-list">
            <div v-for="id in tempWriters" :key="id" class="selected-item">
              <div class="selected-item-info">
                <span class="selected-item-name">{{ getUserName(id) }}</span>
                <span v-if="getUserSite(id)" class="selected-item-site">{{
                  getUserSite(id)
                }}</span>
              </div>
              <el-button
                size="small"
                text
                :icon="Close"
                class="selected-item-remove"
                @click="removeWriter(id)"
              />
            </div>
            <el-empty
              v-if="!tempWriters.length"
              description="暂未选择"
              :image-size="80"
            />
          </el-scrollbar>
        </div>
      </div>
      <template #footer>
        <el-button @click="showWriterDialog = false">取消</el-button>
        <el-button type="primary" @click="confirmWriterSelect">确定</el-button>
      </template>
    </el-dialog>

    <!-- 栏目资料配置弹窗（模板下载 / 员工上传） -->
    <el-dialog
      v-model="showExchangeDialog"
      title="栏目资料配置"
      width="640px"
      class="exchange-config-dialog"
    >
      <el-form label-width="100px">
        <el-form-item label="资料标题">
          <el-input
            v-model="exchangeDraft.label"
            placeholder="如：财务数据收集表"
            clearable
          />
        </el-form-item>
        <el-form-item label="模板文件">
          <div class="exchange-template-editor">
            <div
              v-for="(tpl, idx) in exchangeDraft.templates"
              :key="tpl.url || idx"
              class="exchange-template-item"
            >
              <el-icon><Document /></el-icon>
              <span class="tpl-name" :title="tpl.name">{{ tpl.name }}</span>
              <el-button
                link
                type="danger"
                :icon="Delete"
                @click="removeExchangeTemplate(idx)"
                >删除</el-button
              >
            </div>
            <div
              v-if="!exchangeDraft.templates.length"
              class="exchange-template-empty"
            >
              还没有模板文件，员工将看到空列表
            </div>
            <el-upload
              action="#"
              :auto-upload="true"
              :show-file-list="false"
              multiple
              :before-upload="beforeExchangeTemplateUpload"
              :http-request="handleExchangeTemplateUpload"
            >
              <el-button type="primary" size="small" :icon="Upload"
                >上传模板</el-button
              >
            </el-upload>
          </div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showExchangeDialog = false">取消</el-button>
        <el-button type="primary" @click="confirmExchangeConfig"
          >确定</el-button
        >
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted, computed, nextTick, watch } from "vue";
import {
  Plus,
  Delete,
  Check,
  Tickets,
  Document,
  List,
  FullScreen,
  Aim,
  ArrowRight,
  Download,
  Upload,
  UploadFilled,
  Back,
  UserFilled,
  Edit,
  Search,
  Close,
  FolderOpened
} from "@element-plus/icons-vue";
import { ElMessage, ElLoading, ElMessageBox } from "element-plus";
import { getEsgConfigList, updateEsgConfig } from "@/api/esgConfig";
import { getEsgUserList, uploadEsgFile } from "@/api/esg";
import Sortable from "sortablejs";
import { useRouter } from "vue-router";

const router = useRouter();
// 返回首页
const handleBack = () => {
  router.push("/pdesg/home");
};

// 配置数据
const formConfig = ref([]);
// 保存所有从后端加载的配置记录，包含 id、isDel 等信息
const allConfigRecords = ref([]);
// tabs 网格的 ref
const tabsGridRef = ref(null);
// 存储每个 tab 对应卡片列表的 ref
const cardsListRefs = ref(new Map());
// 存储 Sortable 实例
const sortableInstances = ref([]);
// 字段编辑器的 Sortable 实例
let fieldsSortableInstance = null;

// 添加年份对话框显示状态
const showAddYearDialog = ref(false);
// 年份详情对话框显示状态
const showYearDetailDialog = ref(false);
// 卡片详情对话框显示状态
const showCardDetailDialog = ref(false);
// JSON 导入弹窗显示状态
const showJsonImportDialog = ref(false);
// 当前选中的年份配置
const currentYearConfig = ref(null);
// 当前选中的卡片
const currentCard = ref(null);
// 当前选中的卡片所属的 tab
const currentTab = ref(null);
// 当前正在导入的目标类型：'tab' | 'card'
const importTargetType = ref("");
// 当前正在导入的目标
const currentImportTarget = ref(null);
// 导入弹窗标题
const importDialogTitle = ref("导入 JSON");
// 导入方式：'paste' | 'file'
const importType = ref("paste");
// 粘贴的 JSON 内容
const importJsonContent = ref("");
// 是否全屏
const isFullscreen = ref(false);
// 新选的年份
const newYearValue = ref("");
// 要复制的年份
const copyFromYear = ref("");

// 用户列表（用于填写人下拉选择）
const userList = ref([]);
// 用户映射：userId -> { fullName, site, userId }
const userMap = ref(new Map());
// 用户列表加载状态
const userLoading = ref(false);

// 获取用户列表并建立映射
const fetchUserList = async () => {
  userLoading.value = true;
  try {
    const res = await getEsgUserList();
    const records = res?.data?.records || [];
    // 用 userId 去重，做 fullName + userId + site 的精简映射
    const map = new Map();
    records.forEach(item => {
      if (item.userId && !map.has(item.userId)) {
        map.set(item.userId, {
          userId: item.userId,
          fullName: item.fullName || "",
          site: item.site || ""
        });
      }
    });
    userMap.value = map;
    userList.value = Array.from(map.values());
  } catch (error) {
    console.error("加载用户列表失败", error);
    ElMessage.error("加载用户列表失败");
  } finally {
    userLoading.value = false;
  }
};

// 根据 userId 获取展示名称
const getUserLabel = userId => {
  const u = userMap.value.get(userId);
  if (!u) return userId;
  return u.site ? `${u.fullName}（${u.site}）` : u.fullName;
};

// 根据 userId 获取姓名（仅姓名，用于标签展示）
const getUserName = userId => {
  const u = userMap.value.get(userId);
  return u ? u.fullName : userId;
};

// 根据 userId 获取公司/站点
const getUserSite = userId => {
  const u = userMap.value.get(userId);
  return u ? u.site : "";
};

// ==================== 公用填写人选择弹窗（单例） ====================
// 弹窗显隐
const showWriterDialog = ref(false);
// 搜索关键字
const writerKeyword = ref("");
// 弹窗内临时选中的 userId 集合（确定后才写回 tab）
const tempWriters = ref([]);
// 当前正在编辑填写人的 TAB 引用
const writerTargetTab = ref(null);

// 打开弹窗，载入目标 tab 已有的 writers
const openWriterDialog = tab => {
  writerTargetTab.value = tab;
  tempWriters.value = Array.isArray(tab.writers) ? [...tab.writers] : [];
  writerKeyword.value = "";
  showWriterDialog.value = true;
};

// 按关键字过滤后的用户选项（弹窗内使用）
const filteredWriterOptions = computed(() => {
  const kw = writerKeyword.value.trim().toLowerCase();
  if (!kw) return userList.value;
  return userList.value.filter(
    u =>
      u.fullName.toLowerCase().includes(kw) ||
      (u.site && u.site.toLowerCase().includes(kw))
  );
});

// 限量渲染上限，避免一次性挂载上万个 checkbox 卡顿
const displayLimit = 200;
// 实际渲染的选项：过滤结果 + 已选中的（保证已选项始终可见/可取消）
const displayedWriterOptions = computed(() => {
  const list = filteredWriterOptions.value;
  if (list.length <= displayLimit) return list;
  const head = list.slice(0, displayLimit);
  // 把不在前 displayLimit 内、但已被选中的补进来
  const headIds = new Set(head.map(u => u.userId));
  const selectedExtra = list.filter(
    u => tempWriters.value.includes(u.userId) && !headIds.has(u.userId)
  );
  return [...head, ...selectedExtra];
});

// 确定：把临时选择写回目标 tab
const confirmWriterSelect = () => {
  if (writerTargetTab.value) {
    writerTargetTab.value.writers = [...tempWriters.value];
  }
  showWriterDialog.value = false;
};

// 从已选列表中移除某人
const removeWriter = userId => {
  tempWriters.value = tempWriters.value.filter(id => id !== userId);
};

// 全选当前过滤结果（合并进已选，去重）
const selectAllCurrent = () => {
  const ids = filteredWriterOptions.value.map(u => u.userId);
  tempWriters.value = Array.from(new Set([...tempWriters.value, ...ids]));
};

// 弹窗关闭动画结束后清理引用，释放内存
const handleWriterDialogClosed = () => {
  writerTargetTab.value = null;
  tempWriters.value = [];
  writerKeyword.value = "";
};

// ==================== 栏目资料配置（模板下载 / 员工上传） ====================
const showExchangeDialog = ref(false);
// 当前正在配置资料区的 TAB
const exchangeTargetTab = ref(null);
// 临时编辑中的资料配置（确定后才写回 TAB）
const exchangeDraft = ref({ label: "", templates: [] });

const openExchangeDialog = tab => {
  exchangeTargetTab.value = tab;
  const ex = tab.exchange || {};
  exchangeDraft.value = {
    label: ex.label || "",
    templates: Array.isArray(ex.templates)
      ? JSON.parse(JSON.stringify(ex.templates))
      : []
  };
  showExchangeDialog.value = true;
};

// 删除模板文件（二次确认，保存配置后生效）
const removeExchangeTemplate = async index => {
  const tpl = exchangeDraft.value.templates[index];
  try {
    await ElMessageBox.confirm(
      `确定要删除模板「${tpl?.name || ""}」吗？保存配置后员工将无法下载该模板`,
      "删除确认",
      {
        confirmButtonText: "确定删除",
        cancelButtonText: "取消",
        type: "warning"
      }
    );
  } catch {
    return;
  }
  exchangeDraft.value.templates.splice(index, 1);
};

const beforeExchangeTemplateUpload = file => {
  const isLt100M = file.size / 1024 / 1024 < 100;
  if (!isLt100M) {
    ElMessage.error("模板文件大小不能超过 100MB");
    return false;
  }
  return true;
};

// 模板文件重命名：原文件名_年月日时分秒_3位随机数.后缀
// 加时间戳和随机数，避免同名模板上传时互相覆盖
const buildTemplateFileName = fileName => {
  const lastDotIndex = fileName.lastIndexOf(".");
  const base = lastDotIndex > 0 ? fileName.slice(0, lastDotIndex) : fileName;
  const ext = lastDotIndex > 0 ? fileName.slice(lastDotIndex) : "";
  const now = new Date();
  const pad = n => String(n).padStart(2, "0");
  const timestamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  const randomNum = Math.floor(Math.random() * 1000)
    .toString()
    .padStart(3, "0");
  return `${base}_${timestamp}_${randomNum}${ext}`;
};

// 上传模板文件（管理员维护，加时间戳防止同名覆盖）
const handleExchangeTemplateUpload = async options => {
  const { file } = options;
  const newFileName = buildTemplateFileName(file.name);
  const renamedFile = new File([file], newFileName, { type: file.type });
  const formData = new FormData();
  formData.append("file", renamedFile);

  const loading = ElLoading.service({
    lock: true,
    text: "上传中...",
    background: "rgba(255, 255, 255, 0.8)"
  });

  try {
    const res = await uploadEsgFile(formData);
    if (res.success && res.data) {
      exchangeDraft.value.templates.push({
        name: newFileName,
        url: res.data,
        size: file.size,
        uploadedAt: Date.now()
      });
      ElMessage.success(`${file.name} 上传成功`);
    } else {
      ElMessage.error(res.msg || "上传失败，请重试");
    }
  } catch (error) {
    console.error("上传模板失败", error);
    ElMessage.error("上传失败，请检查网络连接后重试");
  } finally {
    loading.close();
  }
};

// 确定：写回 TAB 配置（点「保存配置」后才真正落库）
const confirmExchangeConfig = () => {
  if (!exchangeTargetTab.value) return;
  const label = (exchangeDraft.value.label || "").trim();
  const templates = exchangeDraft.value.templates || [];

  if (!label && templates.length === 0) {
    // 标题和模板都没有：移除该 TAB 的资料区（其它配置不受影响）
    delete exchangeTargetTab.value.exchange;
    ElMessage.success("已移除栏目资料配置（保存配置后生效）");
  } else {
    exchangeTargetTab.value.exchange = {
      ...(exchangeTargetTab.value.exchange || {}),
      label: label || "栏目资料",
      templates
    };
    ElMessage.success("已更新栏目资料配置（保存配置后生效）");
  }
  showExchangeDialog.value = false;
};

// 初始化
const init = async () => {
  const loading = ElLoading.service({
    lock: false,
    text: "加载中...",
    background: "transparent"
  });

  try {
    const res = await getEsgConfigList({
      pageNo: 1,
      pageSize: 100
    });

    if (res && res.data && res.data.records) {
      allConfigRecords.value = res.data.records;
      // 解析 config 字段为我们需要的格式，只显示未删除的（isDel !== 1）
      formConfig.value = res.data.records
        .filter(record => record.isDel !== 1)
        .map(record => {
          try {
            if (record.config) {
              const parsed = JSON.parse(record.config);
              // 兼容旧数据：确保每个 TAB 都有 writers 数组，保证下拉框可正常双向绑定
              parsed.tabs?.forEach(tab => {
                if (!Array.isArray(tab.writers)) {
                  tab.writers = [];
                }
              });
              return {
                ...parsed,
                id: record.id,
                isDel: record.isDel,
                createdAt: record.createdAt,
                updatedAt: record.updatedAt,
                year: record.year?.toString() || parsed.year
              };
            }
          } catch (e) {
            console.error("解析配置失败", e);
          }
          return {
            id: record.id,
            isDel: record.isDel,
            createdAt: record.createdAt,
            updatedAt: record.updatedAt,
            year: record.year?.toString() || "",
            tabs: []
          };
        });
    }
  } catch (error) {
    console.error("加载配置失败", error);
    ElMessage.error("加载配置失败");
  } finally {
    loading.close();
  }
};

onMounted(() => {
  init();
  fetchUserList();
});

// 统计卡片数量
const countCards = yearConfig => {
  return yearConfig.tabs.reduce((total, tab) => total + tab.cards.length, 0);
};

// 统计字段数量
const countFields = yearConfig => {
  return yearConfig.tabs.reduce((total, tab) => {
    return (
      total +
      tab.cards.reduce((tabTotal, card) => tabTotal + card.fields.length, 0)
    );
  }, 0);
};

// 计算总卡片数
const totalCards = computed(() => {
  return formConfig.value.reduce(
    (total, config) => total + countCards(config),
    0
  );
});

// 计算总字段数
const totalFields = computed(() => {
  return formConfig.value.reduce(
    (total, config) => total + countFields(config),
    0
  );
});

// 打开年份详情
const openYearDetail = yearConfig => {
  currentYearConfig.value = yearConfig;
  showYearDetailDialog.value = true;
};

// 打开卡片详情
const openCardDetail = (card, tab) => {
  currentCard.value = card;
  currentTab.value = tab;
  showCardDetailDialog.value = true;
};

// 添加子控件到字段
const addControlToField = field => {
  if (!field.controls) {
    field.controls = [];
  }
  field.controls.push({
    controlId: generateId("ctrl"),
    controlType: "input",
    label: "新控件",
    placeholder: "",
    options: [],
    value: ""
  });
};

// 从字段中移除子控件
const removeControlFromField = (field, index) => {
  field.controls.splice(index, 1);
};

// 添加选项到控件
const addOptionToControl = control => {
  if (control._tempOption && control._tempOption.trim()) {
    if (!control.options) {
      control.options = [];
    }
    control.options.push(control._tempOption.trim());
    control._tempOption = "";
  }
};

// 从控件中移除选项
const removeOptionFromControl = (control, index) => {
  control.options.splice(index, 1);
};

// 删除当前卡片
const deleteCurrentCard = () => {
  if (currentTab.value && currentCard.value) {
    deleteCard(currentTab.value, currentCard.value.cardId);
    showCardDetailDialog.value = false;
  }
};

// 生成唯一ID
const generateId = prefix =>
  `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

// 确认添加年份
const confirmAddYear = () => {
  if (!newYearValue.value) {
    ElMessage.warning("请选择年份");
    return;
  }

  // 检查年份是否已存在
  const yearExists = formConfig.value.some(y => y.year === newYearValue.value);
  if (yearExists) {
    ElMessage.warning("该年份已存在");
    return;
  }

  let newYearConfig;
  if (copyFromYear.value) {
    // 复制配置
    const sourceConfig = formConfig.value.find(
      y => y.year === copyFromYear.value
    );
    if (sourceConfig) {
      newYearConfig = JSON.parse(JSON.stringify(sourceConfig));
      newYearConfig.year = newYearValue.value;
      delete newYearConfig.id; // 新增年份不传 id
      newYearConfig.isDel = 0; // 新增年份 isDel 设为 0
      // 重新生成所有ID，避免冲突
      regenerateIds(newYearConfig);
    }
  } else {
    // 新建空配置
    newYearConfig = {
      isDel: 0, // 新增年份 isDel 设为 0
      year: newYearValue.value,
      tabs: []
    };
  }

  formConfig.value.push(newYearConfig);

  // 先保存要显示的年份
  const addedYear = newYearValue.value;

  // 重置对话框
  showAddYearDialog.value = false;
  newYearValue.value = "";
  copyFromYear.value = "";

  ElMessage.success(`已添加 ${addedYear} 年`);
};

// 重新生成所有ID，避免复制配置时的ID冲突
const regenerateIds = config => {
  config.tabs.forEach(tab => {
    tab.tabId = generateId("TAB");
    tab.cards.forEach(card => {
      card.cardId = generateId("CARD");
      card.fields.forEach(field => {
        field.fieldId = generateId("field");
        if (field.controls) {
          field.controls.forEach(control => {
            control.controlId = generateId("ctrl");
          });
        }
      });
    });
  });
};

// 删除年份
const deleteYear = year => {
  const yearConfig = formConfig.value.find(y => y.year === year);
  if (yearConfig) {
    yearConfig.isDel = 1; // 标记为删除
    formConfig.value = formConfig.value.filter(y => y.year !== year); // 从显示列表中移除
  }
  showYearDetailDialog.value = false;
  ElMessage.success(`已删除 ${year} 年`);
};

// 添加TAB
const addTab = yearConfig => {
  const newTabId = generateId("TAB");
  yearConfig.tabs.push({
    tabId: newTabId,
    tabName: `新TAB ${yearConfig.tabs.length + 1}`,
    writers: [],
    cards: []
  });
  ElMessage.success("已添加 TAB");
  reinitDragSortDebounced();
};

// 删除TAB
const deleteTab = (yearConfig, tabId) => {
  yearConfig.tabs = yearConfig.tabs.filter(t => t.tabId !== tabId);
  ElMessage.success("已删除 TAB");
  reinitDragSortDebounced();
};

// 添加卡片
const addCard = tab => {
  const newCardId = generateId("CARD");
  tab.cards.push({
    cardId: newCardId,
    cardName: `新卡片 ${tab.cards.length + 1}`,
    cardDescription: "",
    fields: []
  });
  ElMessage.success("已添加卡片");
  reinitDragSortDebounced();
};

// 删除卡片
const deleteCard = (tab, cardId) => {
  tab.cards = tab.cards.filter(c => c.cardId !== cardId);
  ElMessage.success("已删除卡片");
  reinitDragSortDebounced();
};

// 添加字段
const addField = card => {
  const newFieldId = generateId("field");
  card.fields.push({
    fieldId: newFieldId,
    type: "text",
    label: "新字段",
    value: "",
    description: "",
    example: ""
  });
  ElMessage.success("已添加字段");
  // 重新初始化拖动排序
  reinitDragSortDebounced();
};

// 删除字段
const deleteField = (card, fieldId) => {
  card.fields = card.fields.filter(f => f.fieldId !== fieldId);
  ElMessage.success("已删除字段");
  // 重新初始化拖动排序
  reinitDragSortDebounced();
};

// 保存配置到后端
const saveConfig = async () => {
  const loading = ElLoading.service({
    lock: false,
    text: "保存中...",
    background: "transparent"
  });

  try {
    // 创建一个 Map 来处理所有记录
    const recordMap = new Map();

    // 1. 先把所有后端原始记录放入 Map
    allConfigRecords.value.forEach(record => {
      recordMap.set(record.year, { ...record });
    });

    // 2. 更新当前存在的年份配置（包括新增和修改的）
    formConfig.value.forEach(yearConfig => {
      const { id, isDel, createdAt, updatedAt, ...configToSave } = yearConfig;
      const year = parseInt(yearConfig.year);

      if (recordMap.has(year)) {
        // 更新现有记录
        const existingRecord = recordMap.get(year);
        recordMap.set(year, {
          ...existingRecord,
          config: JSON.stringify(configToSave),
          isDel: 0 // 确保未删除标记
        });
      } else {
        // 新增记录
        recordMap.set(year, {
          year: year,
          config: JSON.stringify(configToSave),
          isDel: 0
        });
      }
    });

    // 3. 处理被删除的年份（检查哪些在原始记录中但现在不在 formConfig 中，或者被标记删除的）
    // 先找到所有需要标记为删除的年份
    const currentYears = new Set(formConfig.value.map(y => parseInt(y.year)));
    allConfigRecords.value.forEach(record => {
      if (!currentYears.has(record.year)) {
        // 这个年份在后端有，但现在不在 formConfig 中，标记为删除
        recordMap.set(record.year, {
          ...record,
          isDel: 1
        });
      }
    });

    // 4. 收集所有记录到数组
    const saveList = Array.from(recordMap.values()).map(record => {
      const saveData = {
        year: record.year,
        config: record.config,
        isDel: record.isDel
      };
      // 只有当 id 存在时才传递
      if (record.id) {
        saveData.id = record.id;
      }
      return saveData;
    });

    // 一次性保存
    const result = await updateEsgConfig(saveList);

    // 检查返回结果
    if (result && result.code !== 200) {
      ElMessage.error(result.msg || "保存配置失败");
      return;
    }

    ElMessage.success("配置已保存");
    // 重新加载配置，获取最新的 id
    await init();
  } catch (error) {
    console.error("保存配置失败", error);
    if (error && error.msg) {
      ElMessage.error(error.msg);
    } else {
      ElMessage.error("保存配置失败");
    }
  } finally {
    loading.close();
  }
};

// 导出单个年份配置
const exportSingleConfig = yearConfig => {
  // 移除不需要导出的字段
  const { id, isDel, createdAt, updatedAt, ...configToExport } = yearConfig;
  downloadJSON(configToExport, `esg-config-${yearConfig.year}.json`);
};

// 导出全部年份配置
const exportAllConfig = () => {
  const allConfig = formConfig.value.map(yearConfig => {
    const { id, isDel, createdAt, updatedAt, ...configToExport } = yearConfig;
    return configToExport;
  });
  downloadJSON(
    allConfig,
    `esg-config-all-${new Date().toISOString().slice(0, 10)}.json`
  );
};

// 下载 JSON 文件
const downloadJSON = (data, filename) => {
  const jsonStr = JSON.stringify(data, null, 2);
  const blob = new Blob([jsonStr], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  ElMessage.success("导出成功");
};

// 触发卡片 JSON 导入
const triggerCardImport = () => {
  importTargetType.value = "card";
  currentImportTarget.value = currentCard.value;
  importDialogTitle.value = "导入卡片配置";
  importJsonContent.value = "";
  importType.value = "paste";
  showJsonImportDialog.value = true;
};

// 触发 TAB JSON 导入
const triggerTabImport = tab => {
  importTargetType.value = "tab";
  currentImportTarget.value = tab;
  importDialogTitle.value = "导入 TAB 配置";
  importJsonContent.value = "";
  importType.value = "paste";
  showJsonImportDialog.value = true;
};

// 处理文件选择变化
const handleFileChange = file => {
  const reader = new FileReader();
  reader.onload = e => {
    const result = e.target?.result;
    importJsonContent.value = result;
  };
  reader.readAsText(file.raw);
};

// 确认导入 JSON
const confirmJsonImport = () => {
  if (!importJsonContent.value.trim()) {
    ElMessage.warning("请输入 JSON 内容");
    return;
  }

  try {
    const importedData = JSON.parse(importJsonContent.value);

    if (importTargetType.value === "card" && currentImportTarget.value) {
      // 导入到卡片
      const currentId = currentImportTarget.value.cardId;
      Object.assign(currentImportTarget.value, importedData);
      currentImportTarget.value.cardId = currentId;
    } else if (importTargetType.value === "tab" && currentImportTarget.value) {
      // 导入到 TAB
      const currentId = currentImportTarget.value.tabId;
      Object.assign(currentImportTarget.value, importedData);
      currentImportTarget.value.tabId = currentId;
    }

    ElMessage.success("导入成功");
    showJsonImportDialog.value = false;
    // 清空
    importJsonContent.value = "";
    currentImportTarget.value = null;
    reinitDragSortDebounced();
  } catch (error) {
    ElMessage.error("JSON 格式错误，请检查内容");
    console.error("导入失败:", error);
  }
};

// 导出当前卡片 JSON
const exportCardConfig = () => {
  if (!currentCard.value) return;
  // 移除 cardId，导出纯净的数据
  const { cardId, ...configToExport } = currentCard.value;
  const filename = currentCard.value.cardName
    ? `card-${currentCard.value.cardName}.json`
    : `card-${Date.now()}.json`;
  downloadJSON(configToExport, filename);
};

// 导出 TAB 配置
const exportTabConfig = tab => {
  // 移除 tabId，导出纯净的数据
  const { tabId, ...configToExport } = tab;
  const filename = tab.tabName
    ? `tab-${tab.tabName}.json`
    : `tab-${Date.now()}.json`;
  downloadJSON(configToExport, filename);
};

// 设置卡片列表的 ref
const setCardsListRef = (tabId, el) => {
  if (el) {
    cardsListRefs.value.set(tabId, el);
  } else {
    cardsListRefs.value.delete(tabId);
  }
};

// 初始化所有拖动排序
const initDragSort = () => {
  // 先销毁已有的实例
  destroyDragSort();

  nextTick(() => {
    // 1. 初始化 TAB 拖动排序
    if (tabsGridRef.value && currentYearConfig.value) {
      const tabSortable = Sortable.create(tabsGridRef.value, {
        animation: 150,
        handle: ".tab-card-header",
        ghostClass: "sortable-ghost",
        dragClass: "sortable-drag",
        chosenClass: "sortable-chosen",
        filter: ".add-tab-card",
        onEnd: evt => {
          const { oldIndex, newIndex } = evt;
          if (
            oldIndex !== undefined &&
            newIndex !== undefined &&
            oldIndex !== newIndex
          ) {
            const tabs = currentYearConfig.value.tabs;
            const [movedTab] = tabs.splice(oldIndex, 1);
            tabs.splice(newIndex, 0, movedTab);
            // Vue重新渲染DOM后，需要重新初始化Sortable
            nextTick(() => {
              reinitDragSortDebounced();
            });
          }
        }
      });
      sortableInstances.value.push(tabSortable);
    }

    // 2. 初始化每个 TAB 内部的卡片拖动排序
    if (currentYearConfig.value) {
      currentYearConfig.value.tabs.forEach(tab => {
        const cardsListEl = cardsListRefs.value.get(tab.tabId);
        if (cardsListEl) {
          const cardSortable = Sortable.create(cardsListEl, {
            animation: 150,
            ghostClass: "sortable-ghost",
            dragClass: "sortable-drag",
            chosenClass: "sortable-chosen",
            onEnd: evt => {
              const { oldIndex, newIndex } = evt;
              if (
                oldIndex !== undefined &&
                newIndex !== undefined &&
                oldIndex !== newIndex
              ) {
                const cards = tab.cards;
                const [movedCard] = cards.splice(oldIndex, 1);
                cards.splice(newIndex, 0, movedCard);
                // Vue重新渲染DOM后，需要重新初始化Sortable
                nextTick(() => {
                  reinitDragSortDebounced();
                });
              }
            }
          });
          sortableInstances.value.push(cardSortable);
        }
      });
    }

    // 3. 初始化卡片编辑弹窗内字段拖动排序
    if (
      showCardDetailDialog.value &&
      currentCard.value &&
      currentCard.value.fields
    ) {
      const fieldsEditorEl = document.querySelector(".fields-editor");
      if (fieldsEditorEl) {
        fieldsSortableInstance = Sortable.create(fieldsEditorEl, {
          animation: 150,
          handle: ".field-editor-header",
          ghostClass: "sortable-ghost",
          dragClass: "sortable-drag",
          chosenClass: "sortable-chosen",
          onEnd: evt => {
            const { oldIndex, newIndex } = evt;
            if (
              oldIndex !== undefined &&
              newIndex !== undefined &&
              oldIndex !== newIndex &&
              currentCard.value
            ) {
              const fields = currentCard.value.fields;
              const [movedField] = fields.splice(oldIndex, 1);
              fields.splice(newIndex, 0, movedField);
              // Vue重新渲染DOM后，需要重新初始化Sortable，保证实例和新DOM一致
              nextTick(() => {
                reinitDragSortDebounced();
              });
            }
          }
        });
      }
    }
  });
};

// 销毁拖动排序实例
const destroyDragSort = () => {
  sortableInstances.value.forEach(instance => {
    if (instance && instance.destroy) {
      instance.destroy();
    }
  });
  sortableInstances.value = [];
  // 销毁字段拖动排序实例
  if (fieldsSortableInstance) {
    fieldsSortableInstance.destroy();
    fieldsSortableInstance = null;
  }
};

// 监听年份详情弹窗的显示状态
watch(showYearDetailDialog, val => {
  if (val) {
    // 弹窗打开后初始化拖动排序
    nextTick(() => {
      initDragSort();
    });
  } else {
    // 弹窗关闭时销毁
    destroyDragSort();
  }
});

// 监听卡片详情弹窗的显示状态，打开时重新初始化拖动排序（包含字段拖拽）
watch(showCardDetailDialog, val => {
  if (val) {
    // 弹窗打开后，DOM渲染完成再初始化字段拖动排序
    nextTick(() => {
      initDragSort();
    });
  }
});

// 监听 tabs 的变化，重新初始化拖动排序
const reinitDragSortDebounced = () => {
  destroyDragSort();
  nextTick(() => {
    initDragSort();
  });
};
</script>

<style lang="scss" scoped>
// 主题色变量
$primary-color: #4268f9;
$success-color: #36d399;
$warning-color: #f59e0b;
$danger-color: #f56c6c;
$border-color: #e4e7ed;
$border-light: #ebeef5;
$bg-color: #f5f7fa;
$text-color: #1f2937;
$text-secondary: #6b7280;
$text-placeholder: #9ca3af;

// 基础字体设置
:deep(*) {
  box-sizing: border-box;
}

.esg-config {
  // 统一 Element Plus 主题色变量，让 primary/plain 按钮文字、边框、hover 都跟随 #4268F9
  --el-color-primary: #{$primary-color};
  --el-color-primary-light-3: #6b87fb;
  --el-color-primary-light-5: #a0b3fc;
  --el-color-primary-light-7: #c6d1fd;
  --el-color-primary-light-8: #d9e0fe;
  --el-color-primary-light-9: #ecf0fe;
  --el-color-primary-dark-2: #354fc7;

  min-height: 100vh;
  padding-top: 24px;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto,
    "Helvetica Neue", Arial, "PingFang SC", "Hiragino Sans GB",
    "Microsoft YaHei", "微软雅黑", "Source Han Sans CN", "Noto Sans CJK SC",
    sans-serif;
  font-size: 14px;
  font-feature-settings:
    "tnum" on,
    "lnum" on;
  line-height: 1.6;
  letter-spacing: 0.01em;
  background: linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  text-rendering: optimizelegibility;

  // 页面头部
  .page-header {
    padding: 24px 32px;
    margin: 0 24px 24px;
    background: #fff;
    border-radius: 16px;
    box-shadow:
      0 4px 6px -1px rgb(0 0 0 / 5%),
      0 2px 4px -1px rgb(0 0 0 / 3%);
  }

  .header-content {
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
    align-items: center;
    justify-content: space-between;
  }

  .header-title {
    display: flex;
    gap: 16px;
    align-items: center;
  }

  .title-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 56px;
    height: 56px;
    color: #fff;
    background: linear-gradient(135deg, $primary-color 0%, #7c3aed 100%);
    border-radius: 14px;
    box-shadow: 0 8px 16px -4px rgb(66 104 249 / 30%);
  }

  .title-text {
    h1 {
      margin: 0;
      font-size: 26px;
      font-weight: 700;
      line-height: 1.3;
      color: $text-color;
    }

    p {
      margin: 4px 0 0;
      font-size: 14px;
      color: $text-secondary;
    }
  }

  .action-buttons {
    display: flex;
    gap: 12px;

    .el-button {
      padding: 10px 20px;
      font-weight: 500;
      border-radius: 10px;
      transition: all 0.2s;
    }
  }

  // 主内容区
  .main-content {
    padding: 0 24px 24px;
  }

  // 统计卡片
  .stats-cards {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    gap: 20px;
    margin-bottom: 32px;
  }

  .stat-card {
    display: flex;
    gap: 16px;
    align-items: center;
    padding: 20px;
    background: #fff;
    border-radius: 14px;
    box-shadow: 0 2px 8px rgb(0 0 0 / 4%);
    transition: all 0.3s;

    &:hover {
      box-shadow: 0 12px 24px -8px rgb(0 0 0 / 10%);
      transform: translateY(-3px);
    }
  }

  .stat-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 52px;
    height: 52px;
    font-size: 24px;
    border-radius: 12px;

    &.stat-icon-primary {
      color: $primary-color;
      background: linear-gradient(
        135deg,
        rgb(66 104 249 / 10%) 0%,
        rgb(66 104 249 / 5%) 100%
      );
    }

    &.stat-icon-success {
      color: $success-color;
      background: linear-gradient(
        135deg,
        rgb(54 211 153 / 10%) 0%,
        rgb(54 211 153 / 5%) 100%
      );
    }

    &.stat-icon-warning {
      color: $warning-color;
      background: linear-gradient(
        135deg,
        rgb(245 158 11 / 10%) 0%,
        rgb(245 158 11 / 5%) 100%
      );
    }
  }

  .stat-content {
    .stat-value {
      font-size: 28px;
      font-weight: 700;
      line-height: 1.2;
      color: $text-color;
    }

    .stat-label {
      margin-top: 4px;
      font-size: 13px;
      color: $text-secondary;
    }
  }

  // 章节头部
  .section-header {
    margin-bottom: 20px;

    h3 {
      padding-left: 12px;
      margin: 0;
      font-size: 18px;
      font-weight: 600;
      color: $text-color;
      border-left: 4px solid $primary-color;
    }
  }

  // 年份卡片网格
  .years-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
    gap: 24px;
  }

  // 年份卡片
  .year-card {
    position: relative;
    overflow: hidden;
    cursor: pointer;
    background: #fff;
    border-radius: 18px;
    box-shadow: 0 4px 12px rgb(0 0 0 / 4%);
    transition: all 0.35s cubic-bezier(0.4, 0, 0.2, 1);

    &:hover {
      box-shadow: 0 20px 40px -12px rgb(0 0 0 / 12%);
      transform: translateY(-6px);

      .year-card-gradient {
        transform: scale(1.1);
      }

      .enter-text {
        transform: translateX(-4px);
      }

      .enter-icon {
        opacity: 1;
        transform: translateX(4px);
      }
    }
  }

  .year-card-gradient {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 140px;
    background: linear-gradient(135deg, $primary-color 0%, #7c3aed 100%);
    transition: transform 0.5s ease;
  }

  .year-card-content {
    position: relative;
    padding: 28px 24px 24px;
  }

  .year-card-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 24px;
  }

  .year-badge {
    font-size: 36px;
    font-weight: 800;
    color: #fff;
    letter-spacing: -1px;
  }

  .year-tag {
    padding: 4px 12px;
    font-size: 12px;
    font-weight: 500;
    color: #fff;
    background: rgb(255 255 255 / 20%);
    backdrop-filter: blur(4px);
    border-radius: 20px;
  }

  .year-card-stats {
    display: flex;
    gap: 16px;
    align-items: center;
    justify-content: center;
    padding: 20px 0;
    margin-bottom: 16px;
    background: #f8fafc;
    border-radius: 14px;
  }

  .stat-item {
    text-align: center;
  }

  .stat-number {
    font-size: 24px;
    font-weight: 700;
    color: $primary-color;
  }

  .stat-unit {
    margin-top: 2px;
    font-size: 12px;
    color: $text-secondary;
  }

  .stat-divider {
    width: 1px;
    height: 36px;
    background: #e2e8f0;
  }

  .year-card-footer {
    display: flex;
    gap: 6px;
    align-items: center;
    justify-content: space-between;
    font-weight: 500;
    color: $primary-color;
  }

  .card-actions {
    display: flex;
    gap: 8px;
  }

  .enter-text {
    font-size: 13px;
    transition: transform 0.3s;
  }

  .enter-icon {
    font-size: 14px;
    opacity: 0.7;
    transition: all 0.3s;
  }

  // 添加年份卡片
  .add-year-card {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 280px;
    background: linear-gradient(135deg, #fff 0%, #f8fafc 100%);
    border: 2px dashed #d1d5db;

    &:hover {
      border-color: $primary-color;

      .add-icon-wrapper {
        color: #fff;
        background: linear-gradient(135deg, $primary-color 0%, #7c3aed 100%);
        transform: scale(1.1);
      }
    }
  }

  .add-year-content {
    text-align: center;
  }

  .add-icon-wrapper {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 64px;
    height: 64px;
    margin: 0 auto 16px;
    color: $text-secondary;
    background: #f1f5f9;
    border-radius: 16px;
    transition: all 0.3s;
  }

  .add-icon {
    font-size: 32px;
  }

  .add-text {
    margin-bottom: 6px;
    font-size: 16px;
    font-weight: 600;
    color: $text-color;
  }

  .add-desc {
    font-size: 13px;
    color: $text-secondary;
  }

  // 空状态
  .empty-state {
    padding: 80px 20px;
    margin-top: 32px;
    text-align: center;
    background: #fff;
    border-radius: 18px;
    box-shadow: 0 2px 8px rgb(0 0 0 / 4%);
  }

  .empty-icon {
    margin-bottom: 24px;
    color: #cbd5e1;
  }

  .empty-state {
    h3 {
      margin: 0 0 8px;
      font-size: 20px;
      color: $text-color;
    }

    p {
      margin: 0 0 24px;
      color: $text-secondary;
    }
  }

  // 年份详情对话框
  .year-detail-dialog {
    :deep(.el-dialog__header) {
      padding: 0;
      margin: 0;
      border-bottom: 1px solid $border-color;
    }

    :deep(.el-dialog__body) {
      padding: 20px 24px;
    }
  }

  .year-detail-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 24px;
    font-size: 16px;
    font-weight: 600;
    color: $text-color;
  }

  .year-detail-header-actions {
    display: flex;
    gap: 8px;
  }

  .year-detail-content {
    min-height: 400px;
  }

  // TAB 卡片网格
  .tabs-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(380px, 1fr));
    gap: 20px;
  }

  .tab-card {
    overflow: hidden;
    background: #fff;
    border: 1px solid $border-color;
    border-radius: 10px;
  }

  .tab-card-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 14px 16px;
    background: $bg-color;
    border-bottom: 1px solid $border-color;
  }

  .tab-card-title {
    flex: 1;
  }

  .tab-title-input {
    :deep(.el-input__wrapper) {
      padding-inline: 0;
      background: transparent;
      box-shadow: none;
    }

    :deep(.el-input__inner) {
      font-size: 16px;
      font-weight: 600;
    }
  }

  .tab-card-actions {
    display: flex;
    gap: 6px;
  }

  // 卡片列表
  .cards-list {
    display: flex;
    flex-direction: column;
    gap: 12px;
    max-height: 400px;
    padding: 12px;
    overflow-y: auto;
  }

  .mini-card {
    background: #fff;
    border: 1px solid $border-light;
    border-radius: 8px;
  }

  .mini-card-content {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 14px 16px;
  }

  .mini-card-left {
    flex: 1;
    min-width: 0;
  }

  .mini-card-name {
    margin-bottom: 4px;
    font-size: 15px;
    font-weight: 500;
    color: $text-color;
  }

  .mini-card-desc {
    overflow: hidden;
    font-size: 13px;
    color: $text-placeholder;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  // TAB 级别的填写人选择行（公司概况/公司治理等）
  .tab-writers-row {
    display: flex;
    gap: 8px;
    align-items: center;
    padding: 12px 16px;
    background: rgba($primary-color, 0.04);
    border-bottom: 1px solid $border-color;

    .writers-label {
      display: inline-flex;
      flex-shrink: 0;
      gap: 4px;
      align-items: center;
      font-size: 12px;
      color: $text-secondary;
      white-space: nowrap;

      .el-icon {
        font-size: 13px;
        color: $primary-color;
      }
    }

    // 已选填写人展示区（点击可打开弹窗）
    .writers-display {
      display: flex;
      flex: 1;
      flex-wrap: wrap;
      gap: 6px;
      align-items: center;
      min-width: 0;
      min-height: 28px;
      padding: 2px 10px;
      cursor: pointer;
      background: #fff;
      border: 1px solid $border-color;
      border-radius: 6px;
      transition: border-color 0.2s;

      &:hover {
        border-color: $primary-color;
      }

      .writer-tag {
        margin: 0;
      }

      .writers-more {
        font-size: 12px;
        color: $text-secondary;
      }

      .writers-placeholder {
        font-size: 13px;
        color: $text-placeholder;
      }
    }
  }

  .mini-card-right {
    display: flex;
    gap: 12px;
    align-items: center;
  }

  .field-count-badge {
    padding: 4px 10px;
    font-size: 12px;
    font-weight: 500;
    color: $primary-color;
    background: rgba($primary-color, 0.1);
    border-radius: 12px;
  }

  .mini-card-actions {
    display: flex;
    gap: 6px;
  }

  // 卡片详情对话框
  .card-detail-dialog {
    :deep(.el-dialog__body) {
      padding: 24px;
    }
  }

  .card-detail-content {
    min-height: 300px;
  }

  .add-field-wrapper {
    margin-bottom: 16px;
  }

  .fields-editor {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .field-editor {
    padding: 16px;
    background: $bg-color;
    border-radius: 8px;
  }

  .field-editor-header {
    display: flex;
    gap: 10px;
    align-items: center;
    margin-bottom: 10px;
  }

  .field-label-input {
    flex: 1;
  }

  .field-editor-body {
    display: flex;
    gap: 10px;
  }

  .field-desc-input {
    flex: 1;
  }

  .field-example-input {
    flex: 1;
  }

  .controls-editor {
    padding-top: 12px;
    margin-top: 20px;
    border-top: 1px dashed $border-color;

    :deep(.el-divider__text) {
      padding: 0 10px;
      background-color: $bg-color;
    }
  }

  .add-control-wrapper {
    margin: 12px 0;
  }

  .control-editor {
    padding: 12px;
    margin-top: 12px;
    background: #fff;
    border-radius: 6px;
  }

  .control-editor-header {
    display: flex;
    gap: 12px;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 10px;
  }

  .control-label {
    flex: 1;
  }

  .control-editor-body {
    display: flex;
    gap: 10px;
    align-items: center;
  }

  .options-editor {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }

  // 添加 TAB 卡片
  .add-tab-card {
    display: flex;
    flex-direction: column;
    gap: 10px;
    align-items: center;
    justify-content: center;
    height: 140px;
    cursor: pointer;
    background: #fafafa;
    border: 2px dashed $border-color;
    border-radius: 10px;
    transition: all 0.2s;

    &:hover {
      color: $primary-color;
      background: rgba($primary-color, 0.05);
      border-color: $primary-color;
    }
  }

  .add-icon {
    font-size: 28px;
    color: $text-placeholder;
  }
}

// 拖动排序样式
.sortable-ghost {
  background: #c8ebfb !important;
  opacity: 0.4;
}

.sortable-drag {
  z-index: 1000;
  background: #fff;
  box-shadow: 0 4px 16px rgb(0 0 0 / 15%) !important;
  opacity: 0.8;
}

.sortable-chosen {
  box-shadow: 0 4px 12px rgb(0 0 0 / 10%);
}

// TAB 卡片头部添加可拖动的视觉提示
.tab-card-header {
  cursor: grab;
  user-select: none;

  &:active {
    cursor: grabbing;
  }
}

.mini-card {
  cursor: grab;
  user-select: none;

  &:active {
    cursor: grabbing;
  }
}

// 字段编辑器头部添加可拖动的视觉提示
.field-editor-header {
  cursor: grab;
  user-select: none;

  &:active {
    cursor: grabbing;
  }
}

// Element Plus 主题色覆盖
:deep(.el-button--primary:not(.is-plain, .is-text, .is-link)) {
  background-color: $primary-color;
  border-color: $primary-color;
}

// 图标按钮样式优化
:deep(.el-button--small) {
  padding: 8px;
}

:deep(.el-button:not(.el-button--small)) {
  padding: 10px 12px;
}

:deep(.el-button .el-icon) {
  font-size: 14px;
}

:deep(.el-input__wrapper.is-focus) {
  box-shadow: 0 0 0 1px $primary-color inset;
}

:deep(.el-select .el-input__wrapper.is-focus) {
  box-shadow: 0 0 0 1px $primary-color inset;
}
</style>

<!-- 填写人选择弹窗样式（弹窗 append-to-body，需非 scoped） -->
<style lang="scss">
// 被 teleport 到 body 的弹窗，需在此统一主题色变量（scoped 的 .esg-config 管不到）
.writer-select-dialog,
.year-detail-dialog,
.card-detail-dialog,
.exchange-config-dialog {
  --el-color-primary: #4268f9;
  --el-color-primary-light-3: #6b87fb;
  --el-color-primary-light-5: #a0b3fc;
  --el-color-primary-light-7: #c6d1fd;
  --el-color-primary-light-8: #d9e0fe;
  --el-color-primary-light-9: #ecf0fe;
  --el-color-primary-dark-2: #354fc7;
}

// 栏目资料配置弹窗
.exchange-config-dialog {
  .exchange-template-editor {
    display: flex;
    flex-direction: column;
    gap: 8px;
    width: 100%;
  }

  .exchange-template-item {
    display: flex;
    gap: 8px;
    align-items: center;
    padding: 6px 10px;
    background: #f5f7fa;
    border-radius: 6px;

    .tpl-name {
      flex: 1;
      overflow: hidden;
      font-size: 13px;
      color: #1f2937;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .el-icon {
      color: #6b7280;
    }
  }

  .exchange-template-empty {
    font-size: 12px;
    color: #9ca3af;
  }
}

.writer-select-dialog {
  // 双栏布局
  .writer-dialog-columns {
    display: flex;
    gap: 16px;

    .writer-col {
      display: flex;
      flex: 1;
      flex-direction: column;
      min-width: 0;
      padding: 12px;
      border: 1px solid #e4e7ed;
      border-radius: 8px;
    }

    .writer-col-right {
      flex: 0 0 300px;
      background: #fafbfc;
    }

    .writer-col-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 10px;

      .writer-col-title {
        font-size: 14px;
        font-weight: 600;
        color: #1f2937;
      }
    }
  }

  .writer-search {
    margin-bottom: 10px;
  }

  .writer-list {
    display: block;

    .writer-item {
      display: flex;
      align-items: center;
      width: 100%;
      height: auto;
      padding: 8px 12px;
      margin: 0;
      border-radius: 6px;

      &:hover {
        background: #f5f7fa;
      }

      .writer-item-name {
        font-weight: 500;
        color: #1f2937;
      }

      .writer-item-site {
        margin-left: 10px;
        font-size: 12px;
        color: #9aa4c0;
      }
    }

    .writer-list-more-tip {
      padding: 10px 16px;
      font-size: 12px;
      color: #9aa4c0;
      text-align: center;
    }
  }

  // 右栏已选列表
  .writer-selected-list {
    .selected-item {
      display: flex;
      gap: 8px;
      align-items: center;
      justify-content: space-between;
      padding: 8px 10px;
      border-radius: 6px;
      transition: background 0.2s;

      &:hover {
        background: #eef1f6;
      }

      .selected-item-info {
        display: flex;
        gap: 8px;
        align-items: baseline;
        min-width: 0;

        .selected-item-name {
          font-weight: 500;
          color: #1f2937;
          white-space: nowrap;
        }

        .selected-item-site {
          overflow: hidden;
          font-size: 12px;
          color: #9aa4c0;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
      }

      .selected-item-remove {
        flex-shrink: 0;
        color: #9aa4c0;

        &:hover {
          color: #f56c6c;
        }
      }
    }
  }
}
</style>
