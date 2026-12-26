# 改造清单（湖北工程学院 → 湖北工程学院新技术学院）

本文档记录**所有需要确认或替换的硬编码地址与文案**。原则：抓包验证过的才改，没验证的先关掉，不要靠猜。

## 一、已完成的改造（本 Fork 第一轮）

| 项目 | 文件 | 改动 |
|---|---|---|
| 应用名 | `app.json`、`src/config.ts` | 湖工通 → 新院（曾用名“新院通”；包名、slug、scheme 保持不变） |
| 包名 | `app.json` | `com.hugongtong.campus` → `com.xinyuantong.campus` |
| slug / scheme | `app.json` | `hugongtong` → `xinyuantong` |
| 版本 | `app.json` | 1.0.20 / 21 → 1.0.0 / 1（新包名视为全新应用） |
| 更新通道 | `src/config.ts` | 置空，避免读到上游版本清单 |
| 天气定位 | `src/services/location.ts` | 改为学院路 158 号 `30.933497, 113.905348` |
| 功能开关 | `src/features.ts`（新增） | 水电、充电、图书馆、校内 AI 默认关闭 |
| 底部 Tab | `src/app/(tabs)/_layout.tsx` | 按开关隐藏对应 Tab |
| 法律文档 | `src/constants/legal.ts` | 校名替换、版本 2.1、修正与 MIT 冲突的 5.1/5.3/7.x 条款、增加上游归属声明 |
| 相机权限文案 | `app.json` | 去掉充电相关描述 |

## 二、待你抓包确认后才能改的核心地址

### 1. 统一身份认证 / 办事大厅 / 一卡通

| 位置 | 当前值 | 说明 |
|---|---|---|
| `src/services/hbeu.ts:3` | `HBEU_BASE = https://hghxyx.hbeu.edu.cn` | 一卡通与校园服务平台，含水电缴费 |
| `src/services/hbeu.ts:30` | `EHALL_HOME_URL = https://ehall.hbeu.edu.cn/` | 办事大厅门户 |
| `src/services/hbeu.ts:32` | `ONECARD_SSO_URL = .../berserker-auth/cas/login/wisedu...` | 一卡通 SSO 跳转 |
| `src/services/hbeu.ts:4-5` | `OAUTH_BASIC`（mobile_service_platform） | OAuth 客户端凭据，换学校大概率不同 |
| `src/services/apps.ts` | 30+ 条入口（`authserver.hbeu.edu.cn`、`xgxt.hbeu.edu.cn`、`ehall.hbeu.edu.cn` 等） | 服务大厅列表 |

**已知共享**：统一支付平台地址是主校域名 —— 新技术学院财务处公告里的缴费入口为 `http://cwsf.hbeu.edu.cn:8090/xysf/web/user/userView/login.html`，说明支付侧是共用的。但你的初始密码规则是 `HbeuXysf@+身份证后六位`，主校是 `hb+身份证后6位`，**账号库不同**，所以 OAuth 是否给本校学号签发令牌必须实测。

验证方法：装 Reqable / Charles（安卓需装系统证书），用学号在中兴办事大厅登录一次，记录：
- 登录跳转的真实域名（是 `ehall.hbeu.edu.cn` 还是 `hbeutc.cn` 下的地址）
- 是否出现 `berserker-auth/oauth/token` 请求，返回是否含 `access_token`

### 2. 教务系统（课表）

| 位置 | 当前值 |
|---|---|
| `src/services/jwxt.ts:11` | `http://jwgl.hbeu.edu.cn/jwglxt/xtgl/login_slogin.html` |
| `src/services/jwxt.ts:13-16` | `http://219.138.200.19/jwglxt/...`（主校教务 IP） |
| `src/services/jwxtScripts.ts` | 在教务页面注入 JS 解析课表 DOM |

新技术学院教务处在 `jwc.hbeutc.cn`，其"信息平台"栏挂了教务管理系统入口。**解析脚本强依赖正方教务的具体页面结构**，即使域名换了，DOM 版本不一致也要重写选择器。过渡方案：先用 WebView 直接打开本校教务入口，不做解析。

### 3. 服务大厅入口列表（`src/services/apps.ts`，273–638 行）

30 余条，均为主校地址，需逐条判断：共享（可留）/ 有本校独立地址（要换）/ 本校没有（要删）。建议删到只剩确定的几条，宁可少不要错。

### 4. 其他第三方服务

| 模块 | 文件 | 当前值 | 备注 |
|---|---|---|---|
| 电动车充电 | `src/services/washpayer.ts` | `https://www.washpayer.com` | 设备与账号归属主校 |
| 洗衣 | `src/app/(tabs)/charge.tsx:2134,2155` | `washpayer.com` | 同上 |
| 热水 / 直饮水 | `src/services/qzhq.ts` | `https://qzhqapi.china-qzxy.cn/combination` | 趣智，按学校签约主体区分 |
| 图书馆 / 图书馆 OPAC | ~~`src/services/library.ts`~~（已删除） | 超星 `fid=25361`、`mAppId=11616102`、`mfindhbeu.libsp.com` | 该模块已整体移除，此处仅作历史记录 |
| 水电缴费项目号 | `src/services/hbeu.ts`（`feeitemid: '429'`，共 5 处） | 主校收费项目 ID | 本校项目号不同则水电永远查不出数据 |
| 校内 AI | ~~`src/services/deepseek.ts`~~（已删除） | `http://172.28.23.1:8080` | 校内网 IP，校外不可达；该模块已整体移除 |

## 三、还需要改的界面文案

`湖北工程学院` 仍出现在以下位置，建议在地址确认后一并改为本校表述（避免"界面说本校、实际连主校"的错位）：

- `src/app/(tabs)/timetable.tsx`、`src/app/hbeu-login.tsx`、`src/app/import.tsx`、`src/components/JwxtForms.tsx`：办事大厅登录引导
- ~~`src/app/webview.tsx`：图书馆与存包柜指引~~（已清理：存包柜分支与 libsp 引导脚本均已删除）
- `src/services/jwxt.ts`：教务错误提示
- `src/services/apps.ts`：生活类入口描述文字（服务大厅已不再读取该列表，文件暂留作参考）

## 四、图标与启动图

当前应用图标已按主人提供的湖北工程学院新技术学院校徽图片重制，源图为 `assets/app-icon-source.png`，普通图标、启动图、安卓自适应前景与单色图标均由脚本统一生成：

```bash
npm run icons
```

安卓自适应图标将校徽缩小到中央安全区，避免圆形或圆角裁切遮挡外圈文字；单色图标也从当前校徽提取，不再使用上游“建筑 + 闪电 + 水波”。

注意：校名与校徽不在 MIT 授权范围内，当前仅按主人要求用于个人学习、非官方的服务来源识别，不代表学校授权；如学校或相应权利人提出要求，应停止使用并替换。

## 五、发布前检查

- [x] `src/config.ts` 的 `UPDATE_BASE_URL` 已指向本仓库 `updates/` 的 raw 清单
- [x] `src/config.ts` 的 `PROJECT_HOME_URL` 已填本仓库地址（`DABAIQ8/xinyuantong`）
- [ ] `app.json` 的包名、版本号、versionCode 已是自己的
- [ ] APK 使用自己的签名（`npm run sign:android`），不要复用上游签名
- [ ] `.env.local`、`capture/`、`credentials/` 未提交
- [ ] `npx tsc --noEmit` 与 `npm run lint` 通过
- [ ] README 与 App 内的非官方声明未被删改

## 六、第二轮改造（2026-12-26，收尾版）

需求在收尾阶段被明确收窄：**今日校园体系（学生请假 / 扫码签到 / 辅导员通知）与智慧树整体不做**，理由是拿不到稳定的官方接口，不做半吊子页面。服务大厅因此只保留两个入口。

| 项目 | 文件 | 改动 |
|---|---|---|
| 底部 5 Tab | `src/app/(tabs)/_layout.tsx` + 新增 `todos.tsx` | 课表｜生活｜待办事项｜服务大厅｜我的；补齐此前缺失的 `todos.tsx` |
| 待办事项 | `src/app/(tabs)/todos.tsx`（新增） | 本地增删改查、可选截止日期与备注、完成/删除二次确认、本机持久化（`xyt.todos.v1`）、逾期标识、空状态、分段筛选 |
| 本地提醒 | `src/services/notifications.ts` | 仅在用户主动设置未来提醒时申请权限；完成/删除/改时间时取消旧调度；Android 通知渠道 `todo-reminders`；权限被拒仍可正常使用待办 |
| 服务大厅 | `src/app/(tabs)/services.tsx`（重写） | 只保留 2 个入口：**教务系统、一卡通**；未配置显示「待配置」并说明去 `src/config.ts` 的哪一项填 |
| 我的 | `src/app/(tabs)/profile.tsx`（重写） | 只保留个人基础信息、课表与同步、协议与隐私、数据与更新、外观与主题；移除一卡通/充电/趣智/图书馆账户卡 |
| 功能开关 | `src/features.ts` | 删除 `todayCampus`、`library`、`ai` 三个开关，只留 `timetable/life/utility/charge/todos/services`，并写明已移除功能「不再做占位开关」 |
| 集中配置 | `src/config.ts` | 删除 `todayCampus` / `smartTree` / `isTodayCampusUrl()`；新增 `PROJECT_HOME_URL`（用户自己的 GitHub 项目主页） |
| 启动落点 | `src/app/index.tsx` | 不再强制跳登录页，直接进课表 Tab |
| 残留清理 | 删除 `src/app/deepseek.tsx`、`src/app/library-login.tsx`、`src/state/TodoProvider.tsx` | 同步去掉 `services/apps.ts` 的 `nativeRoute` 字段与 DeepSeek 入口；待办页改为自包含实现 |
| 权限与构建 | `app.json` | 新增 `expo-location`（前台定位文案）、`expo-notifications` 插件、`POST_NOTIFICATIONS` 权限、iOS `bundleIdentifier` 与 `jwglxt.hbeutc.cn` 的 ATS 明文例外 |
| 法律文档 | `src/constants/legal.ts` | 版本 2.1 → 2.2；补充相机/定位/**通知（仅待办本地提醒）**权限说明与待办数据本地化条款；今日校园/签到/通知类描述已随功能一并删除 |

### 第二轮留给主人的待填清单

| 配置项 | 位置 | 现在 | 需要什么 |
|---|---|---|---|
| 一卡通入口 | `CAMPUS.oneCard.home` / `.sso` | 已填 `hghxyx.hbeu.edu.cn`（与主校同一平台，2026-12-26 实测 campus-card 200、CAS 跳 authserver 200） | 用本校账号登录一次确认余额/账单可读 |
| 教务地址 | `CAMPUS.jwxt.base` | `http://jwglxt.hbeutc.cn:20000/jwglxt` | 真账号登录与课表/成绩解析仍需联调 |
| 更新与主页 | `UPDATE_BASE_URL`、`PROJECT_HOME_URL` | 已填本仓库 `DABAIQ8/xinyuantong` 与 `updates/version.json` | 发布 APK 后把 `updates/version.json` 的 versionCode 改大并填 apkUrl/sha256/size |

> 网络备注：本机直连 `github.com:443` 会被拦，`git push` 需要走系统代理
> （实测 `127.0.0.1:7897` 可用）：
> `git -c http.proxy=http://127.0.0.1:7897 push`。用 GitHub 网页或 App 端操作不受影响。
| iOS 真机 | `app.json` → `ios.infoPlist.NSAppTransportSecurity` | 已为 `jwglxt.hbeutc.cn` 开明文例外 | iOS 真机构建后确认能打开 HTTP 教务页面 |

## 七、第三轮收尾（2026-12-26，死代码与文案清理）

第二轮只做到「隐藏入口」，仍留有不可达的代码与声明了不存在功能的条款。本轮把**图书馆 / 校内 AI / 学工系统 / 超星学习通**从代码与法律文案里彻底摘掉，并顺手修掉唯一一条 lint 报错。

| 项目 | 文件 | 改动 |
|---|---|---|
| 删除死代码 | `src/services/library.ts`、`src/services/deepseek.ts`、`src/components/AiMarkdown.tsx` | 三者全仓已无 import；`src/state/UtilityProvider.tsx` 里对 `clearDeepSeekSession` 的调用与 import 一并移除 |
| WebView 清理 | `src/app/webview.tsx` | 删除图书馆存包柜（`hbeulib.lib.letoochina.cn`）跳转提示分支，以及 libsp（`mfindhbeu.libsp.com`）的 `LIBSP_BOOTSTRAP_JS` 引导脚本与注入引用 |
| 类型与开关 | `src/services/apps.ts`、`src/features.ts` | `ServiceCategory` 去掉 `图书馆`；`FEATURES` 去掉 `library` / `ai` 两个恒为 false 的占位开关 |
| 界面文案 | `src/app/appearance.tsx` | 主题预览里的「办事大厅 · 图书馆」改为「办事大厅 · 教务系统」 |
| 缓存注释 | `src/services/cache.ts` | 根目录「时间戳-文件名」临时副本的说明不再写「DeepSeek 上传」，改为「网页上传/选择文件」 |
| 法律文档 | `src/constants/legal.ts` | 版本 2.2 → **2.3**：隐私政策删除「图书馆」「DeepSeek / 校内 AI」整条（原 2.6、2.7）并把 2.8~2.13 顺移为 2.6~2.11；用户协议与免责声明删掉学工系统、超星/学习通、图书馆、AI 对话/文件上传、借阅与预约、对话历史等表述；免责「七、AI 内容、图书馆与第三方内容风险」改为「七、第三方内容与链接风险」并删除原 7.1~7.3；两处把上游项目名误写成「新院通」的地方改回「湖工通」 |
| lint 修复 | `src/app/utility.tsx` | 原 167 行 `useEffect` 里同步 `setState` 改为派生状态（`tabPick` + 参数 key），行为不变，`react-hooks/set-state-in-effect` 报错消失 |

验收：`npx tsc --noEmit` 0 错误；`npx expo lint` 0 问题。

## 八、第四轮：课表改接新技术学院自己的教务系统（2026-12-26）

此前课表虽然抓的是新技术学院正方教务，但**入口挂在「湖北工程学院办事大厅」统一身份认证后面**：没登录办事大厅就不会同步，课表页因此提示「请先登录湖北工程学院办事大厅」。本轮把课表这条链路彻底改成走本校教务。

| 项目 | 文件 | 改动 |
|---|---|---|
| 新增登录页 | `src/app/jwxt-login.tsx`（新增） | 可见 WebView 直接打开 `jwxtLoginUrl()`（`http://jwglxt.hbeutc.cn:20000/jwglxt/xtgl/login_slogin.html`，页面自带 `xxdm=13258`）。用户在学校官方页面上输学号密码（含可能弹出的验证码），页面跳到 `/jwglxt/` 下非登录页后，在同一个 WebView 里注入 `buildTimetableScript` 同源抓课表，成功后写登录态并回课表页 |
| 登录态 | `src/state/UtilityProvider.tsx` | 新增 `jwxtLogged` / `loginJwxt` / `logoutJwxt`，键 `hgt.jwxt.v1`，与办事大厅的 `hgt.ehall.v1` 完全分开 |
| 同步桥 | `src/components/EhallSyncBridges.tsx` | 自动同步的门槛从 `ehallLogged` 换成 `jwxtLogged`；隐藏 WebView 先落 `buildJwxtUrl('/xtgl/index_initMenu.html')`，被踢回 `login_slogin` 就判会话失效并清掉登录态；失败探测改为探教务基址 |
| 界面 | `src/app/(tabs)/timetable.tsx`、`src/components/JwxtForms.tsx`、`src/app/(tabs)/profile.tsx` | 课表页空状态、同步错误条、我的页「课表同步」全部改为「新技术学院教务系统」，登录按钮跳 `/jwxt-login`；「清除本机数据」同时清教务登录态 |
| 一卡通 | `src/app/hbeu-login.tsx` | 统一身份认证登录只保留给一卡通等主校平台，文案说明课表已不再依赖办事大厅 |
| 法律 | `src/constants/legal.ts` | 版本 2.4 → **2.5**：隐私政策 2.2 改为「在本地 WebView 登录新技术学院教务系统同步课表、账号密码不保存」，5.2 的第三方清单把教务系统与统一认证分别对应到各自用途 |

验收：`npx tsc --noEmit` 0 错误；`npx eslint` 对改动文件 0 问题。**真账号登录、课表解析、会话过期后的重新登录均未联调**（教务会话是 `JSESSIONID` 会话 Cookie，杀进程后失效，下次打开需重新登录一次）。
