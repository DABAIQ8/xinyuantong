/** 应用名称与标语 */
export const APP_NAME = '新院通'
export const APP_TAGLINE = '课表 · 生活 · 待办 · 服务大厅'

/**
 * 更新通道（静态站点，版本清单为 {UPDATE_BASE_URL}/version.json）。
 *
 * 当前指向本 Fork 仓库里的 updates/ 目录（raw 直链，无需额外部署）：
 *   https://raw.githubusercontent.com/DABAIQ8/xinyuantong/main/updates/version.json
 * 发布新版时改这个文件里的 versionCode / apkUrl / sha256 即可。
 * 若改用 GitHub Pages，把它替换成 https://dabaiq8.github.io/xinyuantong 亦可。
 */
export const UPDATE_BASE_URL: string =
  'https://raw.githubusercontent.com/DABAIQ8/xinyuantong/main/updates'

/**
 * 项目主页（本 Fork 的 GitHub 仓库地址）。
 * 留空时“我的 → 项目主页”会显示“待填写”。
 */
export const PROJECT_HOME_URL: string = 'https://github.com/DABAIQ8/xinyuantong'

/** 所属学校信息（用于登录页、免责声明与关于页文案） */
export const SCHOOL_NAME = '湖北工程学院新技术学院'
export const SCHOOL_SHORT_NAME = '新技术学院'
/** 上游开源项目（MIT），保留署名用 */
export const UPSTREAM_PROJECT = 'Hiroshi2233/hugongtong'

/**
 * 校园服务地址集中配置。
 *
 * 规则：
 * - 所有 URL / 学校代码 / 接口参数只在这里出现，页面与 service 里不要再写死。
 * - 没有实测过的值一律留空字符串并标 TODO，程序在为空时给出“未配置”提示，不猜测地址。
 * - 修改后无需改界面代码，重启即可生效。
 */
export const CAMPUS = {
  /** 学校官网：https://www.hbeutc.cn/ ，2026-12-26 实测 HTTP 200 */
  homepage: 'https://www.hbeutc.cn/',

  /** 正方（zftal-ui-v5）教务系统 */
  jwxt: {
    /** 教务系统根地址（不含末尾斜杠）。2026-12-26 实测可访问，注意是 HTTP 不是 HTTPS */
    base: 'http://jwglxt.hbeutc.cn:20000/jwglxt',
    /** 登录页相对路径 */
    loginPath: '/xtgl/login_slogin.html',
    /**
     * 学校代码（登录表单 xxdm 字段）。
     * 2026-12-26 实测登录页为 13258；如学校更换代码，改这里即可。
     */
    schoolCode: '13258',
    /** 课表查询 gnmkdm：正方默认 N2151，与本项目原有实现一致 */
    timetableGnmkdm: 'N2151',
    /**
     * 成绩查询 gnmkdm / 路径：TODO 尚未在新技术学院实测。
     * 留空时服务大厅不提供直达，改为打开教务系统首页让用户自行进入。
     */
    scoreGnmkdm: '',
    scorePath: '',
    /** 考试查询 gnmkdm / 路径：TODO 尚未在新技术学院实测 */
    examGnmkdm: '',
    examPath: '',
    /**
     * 登录页实测 dlsfbxyzm=0，即当前未开启登录验证码。
     * 若学校后续开启验证码，把这里改为 true，登录时会提示改走网页登录。
     */
    useCaptcha: false,
  },

  /**
   * 一卡通校园服务：与上游项目同一平台（hghxyx.hbeu.edu.cn），大学生一卡通由主校统管。
   *
   * 2026-12-26 实测（移动端 UA）：
   * - campus-card 页 200；
   * - berserker-auth 统一认证会 302 到 authserver.hbeu.edu.cn/authserver/login，200；
   * - 站点根路径 / 直接访问返回 403，所以 home 不要填裸域名。
   */
  oneCard: {
    home: 'https://hghxyx.hbeu.edu.cn/campus-card/?name=campusCard',
    /** 统一认证入口（wisedu CAS，与上游一致）；实测会跳 authserver.hbeu.edu.cn 登录页 */
    sso: 'https://hghxyx.hbeu.edu.cn/berserker-auth/cas/login/wisedu?targetUrl=https%3A%2F%2Fhghxyx.hbeu.edu.cn%2Fplat%3Fname%3DloginTransit',
  },

  /**
   * 共享洗衣：TODO 本项目没有洗衣机平台接口，也没有实测入口。
   * 学校若上线洗衣小程序/网页，把官方入口填在这里，生活页“洗衣”卡片即可直达。
   */
  laundry: {
    entryUrl: '',
  },

  /**
   * 已明确移除、不再配置的入口（不要再往这里加回占位项）：
   * - 今日校园体系：学生请假、扫码签到、辅导员通知
   * - 智慧树在线课程
   * 原因：这些功能依赖今日校园/智慧树的登录态、签名与服务端校验，个人 App 拿不到稳定接口，
   * 硬接只会做出半吊子页面，因此整体不做，界面也不再出现对应入口。
   */
}

/** 判断配置项是否已经填好（空白字符串视为未配置） */
export function isConfigured(value?: string | null): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

/** 拼出教务系统的绝对地址；path 可以是相对路径或完整地址 */
export function buildJwxtUrl(path: string): string {
  const base = CAMPUS.jwxt.base.replace(/\/+$/, '')
  const clean = path.trim()
  if (!clean) return base
  if (/^https?:\/\//i.test(clean)) return clean
  return `${base}${clean.startsWith('/') ? '' : '/'}${clean}`
}

/** 教务登录页地址（网页登录 / WebView 打开用） */
export function jwxtLoginUrl(): string {
  return buildJwxtUrl(CAMPUS.jwxt.loginPath)
}
