# 二次开发与界面维护

本工作副本基于 [KuroCat](https://github.com/qianyiai/KuroCat) 二次开发。
仓库根目录的 `LICENSE` 保留原项目版权与许可文本。
独立开源仓库可以引用本说明介绍来源和本项目新增内容。

## 本次界面模块

- `src/settingsDesign.ts`：设置页结构、说明、导航与统一入口。移动原有控件节点，保留标识、事件与保存路径。
- `src/settingsDesign.css`：外观、互动、系统三页的石墨黑主题与响应式布局。
- `src/settingsIcons.ts`：本地图标入口，统一尺寸与无障碍装饰属性。
- `src/characterPortraits.ts`：按稳定角色 ID 映射独立头像；自定义覆盖角色继续使用通用图标。
- `src/growthPanel.ts`：休息提醒、成长统计、能量与动作预览的实际表单。
- `src/companionChrome.css`：桌面提示、配置弹层和直播工具栏的共有样式。
- `src/growthDesktop.ts`、`src/growthHudLayout.ts`、`src/growth.css`：自适应左右侧的四行两列信息竖栏与间歇展示。
- `src/growthHudPointer.ts`、`src-tauri/src/growth_hud_bounds.rs`：侧栏原生命中区域的串行同步、校验和清理。
- `src/companionPose.ts`、`src/companionDragPointer.ts` 和 `src-tauri/src/companion_drag_bounds.rs`：按实际绘制的手与前臂补充拖拽区域。桌面端以窗口 CSS 坐标串行同步，原生负责命中与穿透；信息栏、锁定、边缘探头、投喂和钓鱼继续走原规则。
- `src/companionTemper.ts`：新角色三级打字情绪与降温策略；绘制仍复用既有手臂和人物图片。
- `src/liveCompanionGrowth.ts`：原生直播窗的成长动作、能量与暂停同步，按窗口生命周期清理。
- `locales/*.json`：现有九种语言；新增界面说明位于 `settingsUi`，成长与桌面信息位于 `growth`。

设置持久化继续使用既有 Rust/Tauri 命令和广播。
成长数据仍使用独立的原生存储。界面重构沿用输入监听、角色绘制和窗口 insets 坐标契约。
现有窗口留白协议保持，侧栏与 AI 气泡统一申请横向空间。
侧栏按 2D 人物头部、身体轮廓定位，优先右侧，放不下则切左侧，不主动改写用户保存的位置。
新增 `set_growth_hud_bounds` 只登记当前可交互的窗口 CSS 矩形；隐藏、暂停和销毁时清空。
Win/mac 原生拖动和点击兜底排除该区域，Linux 输入区域单独追加它，并保留穿透锁优先级。
新的共享界面逻辑应放在上述独立模块，避免继续扩充原有入口文件。

## 设计原型与资源来源

用户选定的主方向为深色石墨黑、青色控件、荧光绿主导航选中态。
`docs/design/graphite/` 保存互动、外观、系统、桌面和直播五个场景的原型。
桌面场景以最新的 `desktop-column.png` 为准，旧底部信息条原型仅作为历史记录。
`prompts.json` 保存内置 ImageGen 生成提示词与参考说明。
这些原型用于界面排版参考，人物资源和角色动作以项目实际资产及绘制逻辑为准。

统一线性图标来自 [Tabler Icons](https://github.com/tabler/tabler-icons)，按需保存为本地 SVG，运行时无需请求 CDN。
固定源码版本和图标清单见 `src/assets/settings-icons/source.json`。
随附的 `src/assets/settings-icons/LICENSE` 保存其许可文本。
项目现有角色图片继续复用，新增图片角色资源来源另见 `docs/coding-buddy-assets.json`。
六种猫的菜单头像通过内置 ImageGen 分别生成；完整提示词见 `src/assets/character-portraits/source.json`。
运行时使用轻量 WebP，完整 PNG 原图保存在 `docs/media/source/character-portraits/`。
推广及开源文档素材的索引见 `docs/media/README.md`，包括原型、真实截图、对照图与真实动作帧。

## Deskling 品牌与发布

Deskling 在 [独立 GitHub 仓库](https://github.com/AEcru/Deskling) 维护，保留原项目历史、许可证和第三方资源来源。应用窗口、设置标题及 Tauri 产品名已切换为 Deskling。
现有 Rust crate、部分平台的启动项／快捷方式标识及本地数据目录仍沿用原格式。请分别运行两个项目，避免同时使用同一个本地配置目录。
Windows 安装版从5.1.10开始使用 [Deskling Releases](https://github.com/AEcru/Deskling/releases)；5.1.13新增 [Gitee国内镜像](https://gitee.com/aecru/deskling/releases) 的独立版本检查与同包下载兜底。用户点击后才安装，校验SHA-256、字节数、版本及仓库来源。安装包当前未做Authenticode签名；[双源更新与发布文档](update-sources.md)说明校验协议及发布脚本。

> 本项目基于 KuroCat 二次开发，新增图片角色、陪伴成长、休息提醒及重新设计的设置界面。感谢原项目作者与贡献者。原项目版权与许可文本保留在 LICENSE 中。

新增角色的素材、代码入口和可复制提示词见 [角色创建指南](create-character.zh-CN.md)。

## 验证方式

- `npm run build`：TypeScript 检查及 Vite 构建。
- 已执行不写入原生配置的内存 DOM 模拟，覆盖节点迁移、九语言切换、提醒表单、成长按钮与错误反馈。
- 本轮已检查 Windows 真实窗口的三页、展开区、语言切换、音量、名称验证、信息栏提示与原生直播画面；证据见 `design-qa.md`。
- 真人拖拽、跨显示器边缘、系统快捷键及实际 OBS 软件接入仍保留为人工验收项。
- 右侧竖栏为 66 × 76 CSS px，约显示 4 秒、收起 10 秒。四行依次是倒计时、累计按键、成长点、能量剩余时间。
- 信息功能开启时保留透明侧边空间，避免每次出现都调整窗口；隐私、暂停、拖拽等状态暂停显示。
- 人物与侧栏间隔约 3 CSS px。每行支持本地化悬停说明与键盘聚焦，阅读期间暂停自动收起。
- 几何脚本覆盖了 20% 缩放；已观察左右两种侧栏状态，跨显示器边缘未完成可靠自动化复验。
- 本地 Windows 编译与窗口几何单元测试已通过；macOS、Linux 原生运行未在本机验证。

## 三级打字情绪

编程小伙伴会按有效非重复输入的强度，从正常打字进入冒烟，再进入暴躁砸键盘；停止后逐步降温。
热度只影响动画，不改变成长点、统计、真实键盘输入或持久化数据。
默认策略集中在 `companionTemper.ts`：每键加热、持续缓慢降温，停输 1.8 秒后加快降温，并使用升级/降级迟滞防止状态闪跳。
以每秒约 5 次有效按键为例，约 7 秒进入冒烟、18 秒进入暴躁；慢速输入不一定升级。
暴躁双手使用当前按键或真实键盘投影落点，保留抓鼠标、游戏手柄、隐私、拖动、投喂和钓鱼的优先级。
可在互动页的「预览伙伴动作」直接预览「暴躁砸键盘」，预览不增加统计或消耗成长点。
原生直播窗同步预览动作和伙伴能量，并从真实键盘事件记录本地动画热度，不重复统计成长数据。
HTTP OBS 仍使用原有 SSE 输入：已补齐真人按键热度，但未新增成长预览、能量的 HTTP 广播协议。
直播窗的息屏策略保持原有行为，本轮没有扩展系统息屏事件路由。

## Windows 5.1.10 发布与更新

Windows 安装版使用 Deskling 独立单实例锁、数据目录和启动项，可与 KuroCat 并存。更新检查使用 AEcru/Deskling 的 GitHub Releases，后台约每 30 分钟检查一次，用户点击更新后重新取得发布信息，下载 Windows x64 安装包，核验 SHA-256 和体积，再启动安装并重启。5.1.9 的更新模块已关闭，需要先手动安装 5.1.10。发布时递增版本号，附带安装包和 SHA256SUMS，tag 绑定实际构建源码提交。
