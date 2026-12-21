import { http } from "@/utils/http";

export type UserResult = {
  success: boolean;
  data: {
    /** 头像 */
    avatar: string;
    /** 用户名 */
    username: string;
    /** 昵称 */
    nickname: string;
    /** 当前登录用户的角色 */
    roles: Array<string>;
    /** 按钮级别权限 */
    permissions: Array<string>;
    /** `token` */
    accessToken: string;
    /** 用于调用刷新`accessToken`的接口时所需的`token` */
    refreshToken: string;
    /** `accessToken`的过期时间（格式'xxxx/xx/xx xx:xx:xx'） */
    expires: Date;
  };
};

export type RefreshTokenResult = {
  success: boolean;
  data: {
    /** `token` */
    accessToken: string;
    /** 用于调用刷新`accessToken`的接口时所需的`token` */
    refreshToken: string;
    /** `accessToken`的过期时间（格式'xxxx/xx/xx xx:xx:xx'） */
    expires: Date;
  };
};

const baseOmsUrlApi = (url: string) => {
  return `https://api.peidigroup.cn/oms${url}`;
};

const baseUrlApi = (url: string, hasUi = true) => {
  return `https://api.peidigroup.cn/${hasUi ? "ui" : ""}${url}`;
};

// 开发环境下的接口地址（本地后端，便于本地联调）
const baseUrlApiDev = (url: string, hasUi = true) => {
  // if (process.env.NODE_ENV === "development") {
  //   return `http://12.18.1.36:8090/${hasUi ? "ui" : ""}${url}`;
  // }
  return baseUrlApi(url, hasUi);
};

const commonUrlApi = (url: string) => `https://user.peidigroup.cn${url}`;

// 部门组织架构树（user.peidigroup.cn 域名）
export const getDeptTree = () => {
  return http.request("get", commonUrlApi("/attendance/dept/tree"));
};

// 获取业务单元

export const omsGetShops = params => {
  return http.request("get", baseOmsUrlApi("/orders/shopTarget"), {
    params
  });
};

// 新建任务
export const newTask = data => {
  return http.request("post", baseUrlApi("/traceability-flow/new"), {
    data
  });
};

// 获取产品列表
export const getProductList = params => {
  return http.request("get", baseUrlApi("/traceability-flow/page"), {
    params
  });
};

// 删除产品
export const deleteProduct = data => {
  return http.request("post", baseUrlApi("/traceability-flow/delete"), {
    data
  });
};

// 更新产品
export const updateProduct = data => {
  return http.request("post", baseUrlApi("/traceability-flow/update"), {
    data
  });
};

// 新增中检测信息
export const newMiddleCheck = data => {
  return http.request("post", baseUrlApi("/traceability-Info/new"), {
    data
  });
};

// 更新中检测信息
export const updateMiddleCheck = data => {
  return http.request("post", baseUrlApi("/traceability-Info/update"), {
    data
  });
};

// 获取中检测信息
export const getMiddleCheck = params => {
  return http.request("get", baseUrlApi("/traceability-Info/page"), {
    params
  });
};

// 删除中检测信息
export const deleteMiddleCheck = data => {
  return http.request("post", baseUrlApi("/traceability-Info/delete"), {
    data
  });
};

// 获取是否有待分配的任务
export const getTaskUnassigned = params => {
  return http.request("get", baseUrlApi("/task-manage/hasExamine"), {
    params
  });
};

// 下载文件
export const downloadFile = params => {
  return http.request("get", baseUrlApi("prm/common/download", false), {
    params
  });
};

export const fetchStatusList = () => {
  return http.request("get", baseUrlApi("prm/common/enum", false), {
    params: {
      type: "status"
    }
  });
};

export const getFileDownLoadPath = params => {
  return http.request("get", baseUrlApi("/common/download-url"), {
    params
  });
};

// 更新用户信息
export const updateUserInfo = data => {
  return http.request("post", baseUrlApiDev("ui/user/info", false), {
    data
  });
};

// 获取用户信息
export const getUserInfoData = params => {
  if (process.env.NODE_ENV === "development") {
    return http.request("get", baseUrlApiDev("ui/user/info", false), {
      params
    });
  }
  return http.request("get", baseUrlApi("ui/user/info", false), {
    params
  });
};

// 用户离职
export const deleteUser = data => {
  return http.request("post", baseUrlApi("ui/user/delete", false), {
    data: JSON.stringify(data)
  });
};

// 获取积分历史信息
export const getScoreHistoryList = params => {
  if (process.env.NODE_ENV === "development") {
    return http.request("get", baseUrlApiDev("/point/record/page"), {
      params
    });
  }
  return http.request("get", baseUrlApi("/point/record/page"), {
    params
  });
};

// 积分回滚
export const rollbackScoreHistory = data => {
  if (process.env.NODE_ENV === "development") {
    return http.request("post", baseUrlApiDev("/point/record/callback"), {
      data
    });
  }
  return http.request("post", baseUrlApi("/point/record/callback"), {
    data
  });
};

// 获取枚举信息
export const getEnumTypeList = params => {
  return http.request("get", baseUrlApi("/common/enum"), {
    params
  });
};

// 获取积分排行榜信息
export const getScoreRankList = params => {
  if (process.env.NODE_ENV === "development") {
    return http.request("get", baseUrlApiDev("/user/page"), {
      params
    });
  }
  return http.request("get", baseUrlApi("/user/page"), {
    params
  });
};

// 获取用户信息
export const getUserList = params => {
  if (process.env.NODE_ENV === "development") {
    return http.request("get", baseUrlApiDev("/user/page"), {
      params
    });
  }
  return http.request("get", baseUrlApi("/user/page"), {
    params
  });
};

// 调整用户积分
export const updateUseScore = data => {
  if (process.env.NODE_ENV === "development") {
    return http.request("post", baseUrlApiDev("ui/point/point", false), {
      data
    });
  }
  return http.request("post", baseUrlApi("ui/point/point", false), {
    data
  });
};

// 获取配置规则列表
export const getPointRuleList = params => {
  return http.request("get", baseUrlApi("/point/rule/page"), {
    params
  });
};

// 新增积分活动
export const addScoreAction = data => {
  return http.request("post", baseUrlApi("/point/rule/new"), {
    data
  });
};

export interface getExchangeListItem {
  /** 展示/可兑换基地 id：多个基地用英文逗号分隔（如 "3,5"） */
  dataSource: string;
  category: string;
  id: number;
  /** 商品主图，后端已返回带签名参数的完整 URL（http/https 开头，有效期 1 小时） */
  imageUrl: string;
  /** 所需积分（恒为正数） */
  pointsChange: number;
  ruleId: number;
  title: string;
  /** 兑换开始时间，为空表示不限 */
  startTime?: string;
  /** 兑换结束时间，为空表示不限 */
  endTime?: string;
  /** 库存数量：null/负数=不限，0=已售罄，>0=剩余数量 */
  cnt?: number | null;
  /** 每个用户最大兑换次数，null/-1 表示不限 */
  maxRedeemCount?: number | null;
  /** 只读：当前是否在兑换时间内 */
  inTimeRange?: boolean;
  /** 只读：是否已售罄，直接使用此字段；cnt=0 ⇔ true，cnt 为 null/负数（不限）⇔ false */
  soldOut?: boolean;
}

// 兑换商品分页结果
export interface getExchangeListResult {
  records: getExchangeListItem[];
  total: number;
  size: number;
  current: number;
  pages: number;
}

// 获取兑换列表（分页）
export const getExchangeList = (params?: {
  pageNo?: number;
  pageSize?: number;
  category?: string;
  dataSource?: number | string;
  keyword?: string;
}) => {
  return http.request("get", baseUrlApiDev("/point/redeem/list"), {
    params,
    timeout: 60e3
  });
};

// 客户端兑换（扣积分）
// 与 /ui/point/point 底层扣分逻辑一致，额外做商品上下架/兑换时间/积分校验
export const applyRedeem = (data: {
  /** 用户id列表 */
  userIds: Array<number | string>;
  /** 兑换商品id（ui_point_redeem.id） */
  redeemId: number | string;
  /** 操作人id，写入流水 */
  updateUserId?: number | string;
}) => {
  return http.request("post", baseUrlApiDev("/point/redeem/apply"), {
    data,
    timeout: 60e3
  });
};

// 新增兑换商品（multipart：request=JSON 字符串，image=图片文件选填）
export const createRedeemGoods = (formData: FormData) => {
  return http.request("post", baseUrlApiDev("/point/redeem/new"), {
    data: formData,
    timeout: 60e3,
    headers: {
      "Content-Type": "multipart/form-data"
    }
  });
};

// 修改兑换商品（multipart：request=JSON 字符串，image=图片文件选填）
export const updateRedeemGoods = (formData: FormData) => {
  return http.request("post", baseUrlApiDev("/point/redeem/update"), {
    data: formData,
    timeout: 60e3,
    headers: {
      "Content-Type": "multipart/form-data"
    }
  });
};

// 兑换商品上下架（状态以关联规则 is_active 为准）
export const updateRedeemStatus = (params: {
  id: number | string;
  isActive: boolean;
}) => {
  return http.request("post", baseUrlApiDev("/point/redeem/status"), {
    params
  });
};

// 获取兑换记录分页
// 参考《GET /ui/point/record/page》：dataSource 按【用户所属基地】(user.data_source) 过滤，
// 在 SQL 内层子查询先缩小数据集再分页；不传则查全部基地。
export const getRecordPage = (params: {
  pageNo: number;
  pageSize: number;
  /** 基地 id（用户所属基地）：不传=全部基地 */
  dataSource?: number | string;
  searchStr?: string;
  sortStr?: string;
}) => {
  return http.request("get", baseUrlApiDev("/point/record/page"), {
    params
  });
};

// 记录修改
export const updateRecord = (data: any) => {
  return http.request("post", baseUrlApiDev("/point/record/update"), {
    data
  });
};
