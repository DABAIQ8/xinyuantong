/**
 * 功能开关（针对湖北工程学院新技术学院的适配状态）
 *
 * 置为 false 的功能会在界面上隐藏，原因是它依赖上游项目（湖北工程学院主校）
 * 专属的服务地址或账号体系，尚未在本校验证通过。强行保留只会让用户点进去报错。
 *
 * 修好对应的 service 并在真机验证通过后，把开关改回 true 即可，
 * 不需要再改界面代码。
 */
export const FEATURES = {
  /** 课表：依赖 src/services/jwxt.ts 的正方教务实现（默认指向新技术学院公网教务） */
  timetable: true,
  /** 生活：洗浴热水 / 直饮水 / 电费 / 洗衣 / 电动车充电合并到一个 Tab，内部用卡片与分段区分 */
  life: true,
  /** 生活页里的“水电”子页（趣智热水 + 一卡通/电费），依赖上游主校平台适配 */
  utility: true,
  /** 生活页里的“电动车充电”子页，依赖 washpayer 平台与设备归属 */
  charge: true,
  /** 待办事项：纯本地 CRUD + 本地通知，不依赖任何学校服务 */
  todos: true,
  /** 服务大厅 */
  services: true,
  /** 图书馆：本期按需求移除（依赖超星 fid 与本校图书馆 OPAC 地址） */
  library: false,
  /** 校内 AI：本期按需求移除（依赖主校校内网服务） */
  ai: false,
} as const

export type FeatureKey = keyof typeof FEATURES

/**
 * 已明确移除、不再做占位开关的功能：
 * - 今日校园体系：学生请假、扫码签到、辅导员通知
 * - 智慧树在线课程
 * 这些功能都需要学校/平台的登录态、签名与服务端校验，个人 App 拿不到稳定接口，
 * 因此不做半成品入口，界面与服务大厅里也不再出现对应项。日后若拿到正式接口再重新设计。
 */

/** 读取开关，便于在组件里写 enabled('life') */
export function enabled(key: FeatureKey): boolean {
  return FEATURES[key]
}
