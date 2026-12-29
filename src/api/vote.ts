import { http } from "@/utils/http";

const baseUrlApi = (url: string, hasUi = true) => {
  return `https://api.peidigroup.cn/${hasUi ? "ui" : ""}${url}`;
};

const baseUrlApiDev = (url: string, hasUi = true) => {
  return baseUrlApi(url, hasUi);
};

/** 文化标签编码枚举 */
export type VoteTagCode = "sunny" | "fresh" | "responsible" | "reliable";

export interface VoteTagOption {
  code: VoteTagCode | string;
  name: string;
  colorType: string;
  description?: string;
}

export interface VoteDeptOption {
  deptId: string;
  deptName: string;
  count: number;
}

export interface VoteCandidate {
  userId: string;
  fullName: string;
  avatarUrl?: string;
  deptId?: string;
  deptName?: string;
  site?: string;
  isSelf?: boolean;
}

export interface VoteCandidatesData {
  candidateCount: number;
  deptCount: number;
  canVote: boolean;
  hrAdmin: boolean;
  tags: VoteTagOption[];
  departments: VoteDeptOption[];
  candidates: VoteCandidate[];
}

export interface MyVoteTagRecord {
  targetUserId: string;
  targetName?: string;
  tags: string[];
  updatedAt?: string;
}

/** 获取过滤后的智创在册候选员工、部门下拉项、统计及当前用户权限标识 */
export const getVoteCandidates = () => {
  if (process.env.NODE_ENV === "development") {
    return http.request("get", baseUrlApiDev("/vote/tag/candidates"));
  }
  return http.request("get", baseUrlApi("/vote/tag/candidates"));
};

/** 查询当前登录用户自己贴过的有效标签记录（仅本人可见） */
export const getMyVoteTags = (params?: { targetUserId?: string }) => {
  if (process.env.NODE_ENV === "development") {
    return http.request("get", baseUrlApiDev("/vote/tag/mine"), { params });
  }
  return http.request("get", baseUrlApi("/vote/tag/mine"), { params });
};

/** 保存当前登录用户对某位候选员工的最终标签集合（最多 2 项，[] 为清空） */
export const saveVoteTags = (data: {
  targetUserId: string;
  tags: string[];
}) => {
  if (process.env.NODE_ENV === "development") {
    return http.request("post", baseUrlApiDev("/vote/tag/save"), { data });
  }
  return http.request("post", baseUrlApi("/vote/tag/save"), { data });
};

export interface VoteAdminTagRecord {
  id: string;
  voterId: string;
  voterName: string;
  voterDeptId?: string;
  voterDeptName?: string;
  targetUserId: string;
  targetName: string;
  targetDeptId?: string;
  targetDeptName?: string;
  tagCode: string;
  tagName?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface VoteAdminTagQuery {
  pageNo?: number;
  pageSize?: number;
  voterKeyword?: string;
  targetKeyword?: string;
  targetDeptId?: string;
  voterDeptId?: string;
  tagCode?: string;
  startDate?: string;
  endDate?: string;
}

/** HR 后台：分页查询全部实名贴标签明细（仅 voteHrAdmin 白名单可访问） */
export const getVoteAdminTagPage = (params: VoteAdminTagQuery) => {
  if (process.env.NODE_ENV === "development") {
    return http.request("get", baseUrlApiDev("/vote/admin/tag/page"), {
      params
    });
  }
  return http.request("get", baseUrlApi("/vote/admin/tag/page"), { params });
};

/** HR 后台：按筛选条件导出双 Sheet Excel（返回 blob） */
export const exportVoteAdminTag = (params: VoteAdminTagQuery) => {
  if (process.env.NODE_ENV === "development") {
    return http.request("get", baseUrlApiDev("/vote/admin/tag/export"), {
      params,
      responseType: "blob"
    });
  }
  return http.request("get", baseUrlApi("/vote/admin/tag/export"), {
    params,
    responseType: "blob"
  });
};
