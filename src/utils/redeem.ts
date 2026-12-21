/**
 * 兑换商品是否已售罄：直接使用服务端返回的 soldOut，不要用 cnt <= 0 自行计算。
 * 接口约定：
 * - cnt = 0 ⇔ soldOut = true
 * - cnt 为 null 或负数（如 -1，不限库存）⇔ soldOut = false
 * - cnt 仅用于展示剩余数量，null/负数展示为「不限」
 */
export const isRedeemSoldOut = (
  item: { soldOut?: boolean } | null | undefined
): boolean => item?.soldOut === true;
