import dayjs from "dayjs";

/** 是否有兑换时间限制（开始/结束任一存在即视为有限制） */
export const hasRedeemTime = (item: { startTime?: string; endTime?: string }) =>
  !!(item?.startTime || item?.endTime);

export type RedeemTimeState = "before" | "in" | "after";

/**
 * 兑换时间状态：
 * - before：未开始（当前早于 startTime）
 * - after：已结束（当前晚于 endTime）
 * - in：兑换中（在区间内，或时间字段为空表示不限）
 */
export const getRedeemTimeState = (item: {
  startTime?: string;
  endTime?: string;
}): RedeemTimeState => {
  const now = dayjs();
  if (item?.startTime && now.isBefore(dayjs(item.startTime))) return "before";
  if (item?.endTime && now.isAfter(dayjs(item.endTime))) return "after";
  return "in";
};

/** 当前是否在兑换时间内（优先用后端的 inTimeRange，缺失时本地按时间判断） */
export const isInRedeemTime = (item: {
  startTime?: string;
  endTime?: string;
  inTimeRange?: boolean;
}) =>
  typeof item?.inTimeRange === "boolean"
    ? item.inTimeRange
    : getRedeemTimeState(item) === "in";
