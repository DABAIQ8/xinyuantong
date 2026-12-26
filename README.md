# 新院（Xinyuantong）

面向**湖北工程学院新技术学院**校园生活的非官方个人工具应用：课表、生活、待办事项、服务大厅与多主题界面集中在一个 App 内。

> **非官方声明**：本项目为个人开发的学习/自用工具，与湖北工程学院新技术学院、湖北工程学院及其下属部门、后勤服务商、趣智、慧新E校、washpayer 等第三方均无隶属、合作或授权关系。所有第三方服务的使用须遵守其自身用户协议与学校管理规定；作者不对第三方服务的可用性、数据准确性或交易结果承担责任。详见 App 内《用户协议》《隐私政策》《风险告知与免责声明》。

> **上游项目**：本项目是开源项目 [Hiroshi2233/hugongtong](https://github.com/Hiroshi2233/hugongtong)（MIT License，Copyright (c) 2026 LingRan）的二次开发版本，按 MIT 许可保留原作者版权与许可声明（见 [LICENSE](./LICENSE)）。上游作者未参与本 Fork 的开发、维护与发布，也不对其功能、数据与合规性承担任何责任；本项目不代表上游立场，请勿向上游仓库反馈本 Fork 的问题。

## 适配状态

本校与湖北工程学院存在共享系统，也有完全独立的系统。下表是当前代码的实际状态，**未验证通过前不要假装能用**：

| 模块 | 状态 | 说明 |
|---|---|---|
| 课表 | 待真账号验证 | 课表页改为直连新技术学院自己的正方教务：`src/app/jwxt-login.tsx` 在官方登录页 `http://jwglxt.hbeutc.cn:20000/jwglxt/xtgl/login_slogin.html`（2026-12-26 实测 200，页面内置 `xxdm=13258`）内登录，登录成功后在同一 WebView 内抓取课表；已不再依赖「湖北工程学院办事大厅」登录态。真账号登录与课表解析尚未联调 |
| 待办事项 | 已适配 | 纯本地增删改查 + 系统本地提醒（`expo-notifications`），不依赖任何学校服务 |
| 服务大厅 | 已裁剪为 2 个入口 | 只保留 教务系统、一卡通；未实测的地址留空并显示「待配置」 |
| 水电（电费/热水/直饮水） | 待实测 | 仍依赖主校一卡通平台与趣智平台，保留入口但未在本校验证 |
| 电动车充电 | 待实测 | 依赖 washpayer 充电平台与设备归属，未适配 |
| 图书馆 / 校内 AI | 已删除，不做 | 图书馆（含存包柜、超星/学习通）与校内 AI 对话的页面、服务与文案已全部删除，不留入口与死代码 |
| 今日校园体系 / 智慧树 | 已删除，不做 | 学生请假、扫码签到、辅导员通知、智慧树都需要平台登录态与服务端签名，个人 App 拿不到稳定接口，不做半成品入口 |
| 外观与主题 | 已适配 | 5 套配色（清新蓝绿、暖阳奶油、素墨黑白、深空霓虹、雾紫薄荷），支持亮色、暗色与跟随系统 |

开关位置：`src/features.ts`（当前只剩 `timetable / life / utility / charge / todos / services` 六个开关，已移除的功能不再保留占位开关）。逐条待办见 [MIGRATION.md](./MIGRATION.md)。

## 隐私与安全

- 仓库与安装包**不内置任何个人账号、密码、令牌、学号、房间或设备信息**。
- 各功能按需登录，登录态、课表数据、待办事项与提醒时间仅保存在本机（AsyncStorage / SecureStore / 系统 WebView Cookie）。
- 需要登录的页面（统一认证、教务、一卡通）均在官方 WebView 页面中由用户本人完成登录，App 不收集或上传账号密码。
- 相机（扫码绑定/扫码充电）、定位（天气与附近充电站）、通知（待办本地提醒）三项权限都在对应功能里按需申请，不在启动时强弹；拒绝只影响该功能，并给出可读说明。
- 待办提醒由系统本地通知调度，不经任何服务器；本应用不做签到判定、不读取任何通知类官方接口。
- `capture/`、`credentials/`、`builds/`、`.env.local` 等敏感目录/文件已在 `.gitignore` 中排除，请勿提交到公开仓库。

## 技术栈

- Expo SDK 58 / React Native 0.88 / TypeScript（strict）
- expo-router 文件路由
- react-native-webview（统一认证、教务、一卡通、支付页）
- expo-camera（扫码）、expo-location（前台定位）、expo-notifications（待办本地提醒）
- 状态与本机存储：AsyncStorage、expo-secure-store

## 本地运行

环境：Node.js 20+、JDK 17、Android SDK（platform/build-tools 37+）。

```bash
npm install          # postinstall 会执行 scripts/patch-webview-dialogs.mjs
npx expo start       # 开发
npx expo run:android # 本地构建 Android（需已配置 Android SDK / 模拟器或真机）
npm run lint         # ESLint
npx tsc --noEmit     # 类型检查
```

### 环境变量

复制 `.env.example` 为 `.env.local`（已被忽略）后填写：

```bash
EXPO_PUBLIC_QWEATHER_API_KEY=你的和风天气 Key       # 可选
EXPO_PUBLIC_QWEATHER_API_HOST=你的和风天气 API Host  # 可选
```

未配置和风天气时会自动回退到 Open-Meteo，无需任何密钥即可运行。**请勿把真实 Key 提交到仓库**：`EXPO_PUBLIC_*` 会被明文打包进 APK，反编译即可取得。

### 关于天气定位

天气固定定位在湖北工程学院新技术学院（孝感市孝南区学院路 158 号，约 `30.933497, 113.905348`），不申请手机定位权限；定位权限只在天气、附近充电站、官方网页地图等用户主动触发的场景请求。坐标在 `src/services/location.ts`。

### 我的（个人页）保留项

个人基础信息、课表与同步、协议与隐私（用户协议 / 隐私政策 / 免责声明）、数据与更新（版本与检查更新、项目主页、清理缓存、清除本机数据）、外观与主题。更新源与项目主页都指向本 Fork 自己的 GitHub：`src/config.ts` 的 `UPDATE_BASE_URL`（本仓库 `updates/version.json`）与 `PROJECT_HOME_URL`（`DABAIQ8/xinyuantong`），不指向上游作者地址；留空时界面显示「待填写」。

### 更新通道

更新地址位于 `src/config.ts` 的 `UPDATE_BASE_URL`，**本 Fork 默认留空**（留空时“检查更新”提示已是最新版本，不影响使用）。部署自己的静态清单后填写自己的地址，清单文件为 `/version.json`：

```json
{ "version": "1.0.0", "versionCode": 1, "url": "https://你的域名/新院-1.0.0.apk", "notes": "更新说明" }
```

**不要沿用上游作者的更新地址**，否则用户会被引导去下载上游版本。

## 目录结构

```
src/
  app/           # expo-router 页面（tabs、webview、登录、设置等）
  components/    # UI 组件与 WebView 桥接
  services/      # 教务、办事大厅、一卡通、充电、天气、本地通知等接口封装
  state/         # App / 水电 / 充电 / 主题 Provider
  config.ts      # 应用名、学校信息、更新地址
  features.ts    # 功能开关（未适配的模块在这里关掉）
  config/        # 天气密钥配置（环境变量）
  theme.ts       # 5 套主题配色
  constants/     # 法律文档（用户协议 / 隐私政策 / 免责声明）
plugins/         # Expo 配置插件（CMake 短路径）
scripts/         # 图标、签名、WebView 弹窗补丁脚本
```

## 贡献

欢迎提交 Issue 与 Pull Request。提交前请确保：

- 不包含个人登录信息、Cookie、令牌、学号、手机号或抓包文件；
- 不加入绕过计费、篡改数据或未授权的写操作；
- `npx tsc --noEmit` 与 `npm run lint` 通过。

## 许可协议

本项目沿用上游的 [MIT License](./LICENSE) 开源，原始版权归 LingRan 所有（Copyright (c) 2026 LingRan），本 Fork 新增部分的版权归本 Fork 作者所有。

依据 MIT 许可，你可以自由使用、修改、再发布，**唯一硬性义务**是在所有副本或实质性部分中保留原作者的版权声明与许可声明。校名、校徽、第三方接口与品牌名称不属于 MIT 授权范围，归各自权利人所有。

当前应用图标使用主人提供的湖北工程学院新技术学院校徽图片，仅用于个人学习与非官方的服务来源识别，不代表学校授权；如学校或相应权利人提出要求，应停止传播并替换。
