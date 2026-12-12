Deskling 基于 [qianyiai/KuroCat](https://github.com/qianyiai/KuroCat) 二次开发。感谢上游提供桌宠引擎、键鼠反馈与原生窗口能力；保留上游 Git 历史、版权声明与 MIT 许可。

<p align="center"><img src="docs/media/readme/deskling-banner.svg" width="100%" alt="Deskling — 敲键盘时，有个小伙伴陪着你"></p>

<h1 align="center">让桌面，多一点陪伴。</h1>
<p align="center">敲键盘，它跟着忙；停下来，一起休息。<br><strong>会回应你的桌面伙伴，也是记得下班、专注和日常小事的提醒搭子。</strong></p>

<p align="center">
  <a href="https://github.com/AEcru/Deskling/releases/latest"><strong>下载 Windows 版</strong></a> &nbsp; / &nbsp;
  <a href="https://gitee.com/aecru/deskling/releases"><strong>国内下载 · Gitee</strong></a> &nbsp; / &nbsp;
  <strong>简体中文</strong> · <a href="README.en.md">English</a>
</p>
<p align="center">
  <a href="LICENSE"><img src="docs/media/readme/license.svg" height="28" alt="MIT license"></a>
  <a href="#下载与开始"><img src="docs/media/readme/windows.svg" height="28" alt="Windows verified"></a>
  <a href="#开发与共创"><img src="docs/media/readme/stack.svg" height="28" alt="Tauri 2 / Rust / TypeScript"></a>
  <a href="#功能地图"><img src="docs/media/readme/languages.svg" height="28" alt="9 interface languages"></a>
</p>
<p align="center"><a href="#先看看它">实机演示</a> · <a href="#选一个合眼缘的伙伴">角色画廊</a> · <a href="#把提醒交给桌边的它">通知中心</a> · <a href="#给日常多一点照顾">孕妈模式</a> · <a href="#把你的角色带到桌面上">创建角色提示词</a></p>

## 先看看它

<table>
  <tr>
    <td align="center" width="50%"><a href="docs/media/showcase/deskling-demo-original.mp4"><img src="docs/media/showcase/deskling-demo.gif" width="316" alt="实际运行录屏：打字、鼠标互动、冒烟、砸键盘及待机"></a></td>
    <td align="center" width="50%"><img src="docs/media/showcase/deskling-hero.png" width="316" alt="阿木木AEcru与人物旁的紧凑信息栏，透明背景"></td>
  </tr>
</table>

这段 GIF 来自实际运行录屏。点击左图可打开 [原始 MP4](docs/media/showcase/deskling-demo-original.mp4)，查看更清晰的动作细节。

| 一起忙 | 一起歇 | 记住重要的小事 |
| --- | --- | --- |
| 键鼠反馈、拖动互动、打字情绪升级。 | 待机动作、钓鱼、投喂和成长里程碑。 | 下班、专注、自定义循环提醒与日常照顾。 |

## 下载与开始

1. 从 [GitHub Releases](https://github.com/AEcru/Deskling/releases/latest) 或 [Gitee 国内镜像](https://gitee.com/aecru/deskling/releases) 下载 `Deskling_*_x64-setup.exe` 并安装。日常桌宠、计数和提醒功能无需配置 AI 账号。
2. 右键桌宠打开设置，在「外观」选择大小与透明度。新资料目录默认只有 **阿木木AEcru**；在「角色库」输入编号（如 `aecru/lucky`）再手动添加其他伙伴。已有用户升级保留原角色。顶部语言菜单支持九种界面语言。
3. 在「互动」开启侧边信息栏，再到「通知」设置下班时间或新增一条提醒。让应用保持运行，桌边的伙伴就能到点提醒你。

**当前稳定版：5.2.4 · Windows x64。** [查看发布说明](docs/releases/v5.2.4.md)。Windows 使用独立资料目录 `%APPDATA%/Deskling`，可与 KuroCat 并存。安装包尚未做 Authenticode 签名。macOS、Linux 与 Android 保留上游代码，尚未完成与 Windows 同范围的 Deskling 新功能实机验证。

## 选一个合眼缘的伙伴

<table>
  <tr>
    <td align="center" width="25%"><img src="src/assets/real-tabby/body.png" height="155" alt="写实狸花角色原画"><br><strong>写实狸花</strong><br>熟悉的毛茸茸</td>
    <td align="center" width="25%"><img src="src/assets/cocoa-puppy/body.png" height="155" alt="可可小狗角色原画"><br><strong>可可小狗</strong><br>换个伙伴继续忙</td>
    <td align="center" width="25%"><img src="src/assets/fantuan-golden/body.png" height="155" alt="饭团金渐层角色原画"><br><strong>饭团 · 金渐层</strong><br>圆乎乎的陪伴</td>
    <td align="center" width="25%"><img src="src/assets/baibai-white/body.png" height="155" alt="白白异色瞳白猫角色原画"><br><strong>白白</strong><br>一蓝一绿的眼睛</td>
  </tr>
</table>

这里展示的是透明身体原画，运行时会配合独立手部、键盘和鼠标绘制。另有 **阿木木AEcru** 人物角色，以及上游经典猫咪等可选形象。原生猫咪支持对应的 3D / 2D 绘制；新增分层角色采用立体风格的 2D 动画，各角色可用装扮与设备选项以设置页为准。

**5.1.20 新伙伴：[lucky · 银灰虎斑](src/assets/lucky-tabby/body.png)**，保留银灰黑纹、黄绿色眼睛和白色趾尖，使用独立前肢参与键鼠互动。[资源与实际生成提示词](docs/lucky-tabby-assets.json) · [发布说明](docs/releases/v5.1.20.md)

新安装不会自动加入画廊中的其他形象。打开「外观 → 角色库」输入编号，导入后再切换；后续角色包可独立更新，无需为每个新角色升级 EXE。[全部编号与使用说明](docs/character-library.md) · [制作与发布角色包](docs/character-package-authoring.md)

**新角色「12」：** 橘白毛色、绿色眼睛与豹纹背心。在角色库输入 **`aecru/12`** 手动导入，适用于 5.2.0 及以上版本。[透明角色原画](characters/aecru/12/1.0.0/body.png) · [资源与生成提示词](docs/character-12-assets.json)

想换成你自己、原创人物或有授权的宠物形象？[直接复制角色创建提示词 ↓](#把你的角色带到桌面上)

## 打字有回应，休息也有小惊喜

<table>
  <tr>
    <td align="center" width="50%"><img src="docs/media/showcase/coding-buddy-rage-transparent.gif" width="260" alt="阿木木AEcru打字升温、头顶冒烟和砸键盘的实际透明动作"></td>
    <td align="center" width="50%"><img src="docs/media/showcase/coding-buddy-fishing-cutout.png" width="260" alt="人物在船上钓鱼的透明场景"></td>
  </tr>
</table>

- **忙起来，会升温。** 持续打字会逐渐经历难受 → 辛苦 → 生气 → 非常生气 → 暴躁如雷。汗滴逐渐增多，接着眉头收紧、蒸汽升起，最高阶段才会砸键盘或甩尾敲桌。停手后动作放缓，五个阶段分别保留 2、4、6、8、10 分钟。期间续打会接上进度并重新计时，超时后逐级冷却。回车、退格和空格仍有各自的反应。
- **拖到喜欢的位置。** 人物的手、袖子与身体沿实际绘制区域响应拖动，键鼠动作复用实时输入状态。各形象的表现随角色能力而不同。
- **成长有记录。** 本次按键、累计按键、成长点和里程碑留在本地；成长点可补充伙伴能量。能量代表伙伴状态，和下班倒计时分别显示。
- **试试不同节奏。** 在「互动」预览动作，或进入钓鱼和投喂场景。预览不会增加有效按键计数，也不会消耗成长点。

## 把提醒交给桌边的它

**外观 / 互动 / 通知 / 系统，四个 Tab 一行直达。** 提醒统一放进「通知」，分类默认收起，需要时再展开。

| 板块 | 可以做什么 | 一个用法 |
| --- | --- | --- |
| 下班与专注 | 保存每日下班时间、自定义名称、开启 25 分钟专注。 | 设置一次下班时间，次日继续沿用本地安排。 |
| 自定义通知 | 填标题、内容、开始日期和时间；支持修改、启停及删除确认。 | 每天下午休息，每周整理桌面，或每年提醒一个纪念日。 |
| 孕妈与日常照顾 | 孕周档案、叶酸安排、真实预约、可选记录和频率控制。 | 用「刚吃完早餐」安排当天的早餐后提醒。 |

**单次 / 每天 / 每周 / 每月 / 每年**，一套规则即可覆盖多数日常安排。每周跟随开始日期的星期；每月、每年遇到不存在的日期会跳过，例如非闰年的 2 月 29 日。使用本机时间，唤醒后只补当天待提醒，不堆积历史通知。

5.1.18 的通知卡支持**悬停或键盘聚焦展开全文**。长标题和正文一起滚动，确认按钮保持可见；侧边空间不足时换到另一侧。平时信息栏轮换显示倒计时、累计按键、成长点与能量，到点后切换为提醒内容。

提醒需要应用运行，并开启侧边信息栏；关机或退出后不会由系统服务补发。[通知完整说明](docs/notifications.md) · [5.1.18 交互改进与示例](docs/notification-ui-qa.md)

## 给日常多一点照顾

**5.2.2 新增12条日常小提示：** 孕吐、气味敏感、疲劳、反酸等内容按耐受和需要呈现，每天最多自动新增一条，不增加原有提醒总量。[内容与权威来源](docs/pregnancy-comfort-tips.md) · [发布说明](docs/releases/v5.2.2.md)

**5.2.1 上班关怀：** 可先开启再补档案，温和引导支持「去设置／稍后／不再提示」；工作日、上下班时间可自定，下班前关怀替代固定晚间总结。旧资料不自动覆盖原有时段。[操作与兼容说明](docs/pregnancy-workday-care.md) · [发布说明](docs/releases/v5.2.1.md)

孕妈模式是可选的本地记录与提醒工具。在「通知 → 孕妈与日常照顾」配置后使用；不使用时保持关闭。

| 关注的事 | Deskling 怎么帮忙 |
| --- | --- |
| 现在第几周了 | 输入末次月经与周期、已知预产期，或基准日期和已知孕周，自动估算并随自然日推进。 |
| 早餐后的安排 | 默认早餐后 30 分钟提醒叶酸，可改间隔；支持实际早餐时间和「今天已服」，避免重复催促。 |
| 预约与就诊准备 | 保存自己填写的产检时间、准备事项、陪同安排与问题清单。 |
| 把生活记清楚 | 自愿记录三餐、饮水打卡、坚果、睡眠、心情和备注；提醒确认与真实打卡分开保存。 |
| 少一点打扰 | 每日/时段上限、提醒间隔、免打扰、今日暂停、稍后与关闭某条提醒。 |
| 留下自己的节奏 | 查看已有记录形成的周报，导出或导入本地备份，按需结束模式或清除资料。 |

早餐后 30 分钟是**可调整的个人安排**，不是统一最佳服药时间。孕周与预产期是估算，需以医护意见校正；应用不提供诊断、剂量或治疗建议。界面支持九语言，生活提示正文提供中英文，其他语言回退英文。

[孕妈模式指南](docs/pregnancy-mode.md) · [日常照顾完整清单](docs/pregnancy-mode-v3.md)

## 更新，少操心一点

| 你看到的 | 程序做的 |
| --- | --- |
| 发现新版本 | 同时检查 Deskling 的 GitHub 与 Gitee 正式发行版。 |
| 正在识别最佳下载线路 | 对同一安装包的小段下载进行测速，选择当前可用线路。 |
| 版本与下载进度 | 使用真实下载字节展示进度；失败时可切换一次经过核验的备用线路。 |
| 校验、安装与重启 | 大小与 SHA-256 校验通过后，Windows 自动进入安装和重启流程。 |

更新由你点击开始，不会悄悄替换程序。两仓库使用同一构建产物；新版进度界面从 **5.1.18 安装后**生效。从更早版本升级到它时，首次下载仍由旧版界面显示。更早的 5.1.10–5.1.12 用户需手动安装 5.1.13 或更高版本，才能使用 Gitee 更新兜底。

**5.1.19 新增：**更新浮窗可选择「不再提示」，仅忽略当前版本并保存到本地；后续版本仍会提醒，也可在设置中手动检查更新。[更新机制与校验说明](docs/update-sources.md) · [发布记录](docs/releases/v5.1.19.md)

## 功能地图

| 想配置什么 | 去哪里 | 说明 |
| --- | --- | --- |
| 角色、大小、透明度、适用装扮 | 外观 | 不同角色的能力按需显示。 |
| 成长、能量、动作预览、钓鱼与侧栏 | 互动 | 日常玩法和显示开关。 |
| 下班、专注、自定义通知、孕妈照顾 | 通知 | 分类收起，按需配置。 |
| 置顶、帧率、全屏避让、自启和高级连接 | 系统 | 高级能力使用时再展开。 |
| OBS、原生直播窗、MCP与任务状态联动 | 对应高级连接 | 保留上游能力；Deskling补充人物动作与成长状态同步。 |
| 简中、繁中、英、日、韩、西、葡、俄、德 | 顶部语言菜单 | 用户自己填写的通知与备注保留原文。 |

**关于本地资料：**成长功能保存汇总次数，不保存输入内容；自定义通知与孕妈资料保存在本机。检查更新会访问发行仓库，启用可选连接会产生相应的本地或外部通信。详情见[技术说明](docs/secondary-development.md)、[通知说明](docs/notifications.md)与[孕妈隐私说明](docs/pregnancy-mode.md)。

## 把你的角色带到桌面上

不止换一张头像。参考阿木木AEcru的创建过程，把角色拆成透明图层，再接入实时键鼠、拖动和情绪动作。已经整理好**资源规格、真实生成提示词、代码接入点与验收步骤**。

**[完整中文教程](docs/create-character.zh-CN.md) · [English guide](docs/create-character.md) · [阿木木素材与提示词](docs/coding-buddy-assets.json) · [白白分层示例](docs/baibai-white-assets.json)**

把方括号替换成自己的设定，附上有权使用的参考图，将整段交给能访问源码的 AI 编码助手：

```text
请在 Deskling 中新增一个可选的 2D 分层角色，保留已有角色与设置。
角色编号：[作者/角色，例如 artist/silver-cat，唯一且后续版本沿用]
中英文名称：[名称]
形象与姿态：[人物/动物、脸、服饰或毛色、比例、坐姿、非对称特征]
参考图与公开使用权限：[附件、来源与许可]
目标平台与缩放：[例如 Windows，100% 和 150%]

先阅读 docs/character-package-authoring.md、docs/create-character.zh-CN.md、docs/coding-buddy-assets.json，
以及 src/illustratedCharacters.ts 的现有配置；动物可参考白白的分层资源。
制作同一风格、光线和构图的真实透明 PNG：定稿、去掉设备与下前肢的
身体（保留坐姿身体与后腿）、可独立移动的手/爪/前肢、角色头像；非对称特征分别提供左右资源。
记录原图、实际生图提示词、尺寸、裁剪与公开权限，检查浅深背景透明边缘。

制作 layered-2d-v1 独立角色包配置，提供名称翻译和真实资源许可；不要修改内置角色注册表，
不要将未来新角色默认加入 EXE。按角色配置
眼睛、肩膀、手腕、身体边界和动作能力。复用实时键鼠、程序化手臂与拖动命中，
按角色能力校准输入、待机、情绪升级与冷却，尊重暂停、隐私和穿透规则。
同步信息栏和支持的直播入口，预览动作不得增加统计或消耗成长点。

用 scripts/character-pack.mjs build 生成角色版本目录和索引，执行 verify 和正式校验。
在支持角色库的客户端输入编号导入，实测切换、落手、抓鼠标、手臂拖动、情绪、
信息栏避让与多种缩放。保存干净截图与来源说明，列明未验证的平台和行为。
有明确发布授权时再同步 GitHub/Gitee 角色目录；本流程不需要为新角色重新发布 EXE。
```

## 开发与共创

技术栈为 **Tauri 2 + Rust + TypeScript + Canvas / Three.js**。Windows 开发需要 Node.js、Rust MSVC、Visual Studio C++ Build Tools 与 WebView2；参见 [Tauri 环境要求](https://v2.tauri.app/zh-cn/start/prerequisites/)。

```sh
git clone https://github.com/AEcru/Deskling.git
cd Deskling
npm ci
npm run tauri:dev
```

国内可将 clone 地址替换为 `https://gitee.com/aecru/deskling.git`。开发模式依赖本地服务；日常使用请安装 Release 安装包。

| 命令 | 用途 |
| --- | --- |
| `npm run build` | TypeScript 检查与前端构建。 |
| `npm run tauri:build` | 构建原生桌面包。 |
| `node scripts/verify-notifications.mjs` | 通知重复规则、日期与语言检查。 |
| `npm run verify:pregnancy` | 孕周、提醒与记录边界检查。 |

欢迎带着截图、复现步骤和运行环境提交 [Issue](https://github.com/AEcru/Deskling/issues)；也欢迎贡献角色、文档与代码。角色资源请注明来源和公开使用权限。想了解实现，先看[二开技术说明](docs/secondary-development.md)与[素材库](docs/media/README.md)。

## 致谢与许可

**KuroCat 提供的基础：**原猫咪及绘制模式、全局键鼠反馈、原生窗口与隐私保护、钓鱼和投喂机制、MCP及任务联动等。

**Deskling 增加或改进：**人物和写实分层角色、五级打字情绪与动作、成长和能量、贴身信息栏、四页设置与通知中心、自定义循环提醒、孕妈及日常照顾、双源更新体验、人物直播动作同步、角色创建工作流。

[上游 KuroCat](https://github.com/qianyiai/KuroCat) · [MIT 许可](LICENSE) · [Tabler Icons](src/assets/settings-icons/LICENSE) · [大肥鱼素材许可](src/assets/dafeiyu/LICENSE-MIT.txt) · [头像来源记录](src/assets/character-portraits/source.json)

不同角色、图标和第三方素材以各自来源记录及许可为准。感谢每一位让桌面更有趣的贡献者。
