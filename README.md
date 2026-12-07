Deskling 基于 [qianyiai/KuroCat](https://github.com/qianyiai/KuroCat) 二次开发。感谢原项目提供桌宠引擎、键鼠反馈与原生窗口能力；保留上游 Git 历史、版权声明及 MIT 许可。

<p align="center">
  <img src="src/assets/coding-buddy.png" width="72" alt="Deskling Coding Buddy">
</p>
<h1 align="center">Deskling</h1>
<p align="center">
  <strong>敲键盘时，有个小伙伴陪着你。</strong><br>
  <sub>开源桌面伙伴 · 键鼠互动 · 三级情绪 · 下班与专注提醒</sub>
</p>
<p align="center">
  <a href="LICENSE"><img src="docs/media/readme/license.svg" height="30" alt="MIT license"></a>
  <a href="docs/secondary-development.md"><img src="docs/media/readme/windows.svg" height="30" alt="Windows validated"></a>
  <a href="docs/secondary-development.md"><img src="docs/media/readme/stack.svg" height="30" alt="Built with Tauri 2, Rust and TypeScript"></a>
  <a href="#deskling-新增和改进了什么"><img src="docs/media/readme/languages.svg" height="30" alt="9 UI languages"></a>
</p>
<p align="center"><strong>简体中文</strong> · <a href="README.en.md">English</a></p>
<p align="center"><img src="docs/media/readme/play.svg" width="16" height="16" alt=""> <a href="#实机演示">实机演示</a> &nbsp; · &nbsp; <img src="docs/media/readme/terminal.svg" width="16" height="16" alt=""> <a href="#从源码运行">源码运行</a> &nbsp; · &nbsp; <a href="#创建你自己的角色">创建自己的角色</a> &nbsp; · &nbsp; <a href="docs/media/README.md">素材库</a></p>

## 实机演示

<table>
  <tr>
    <td align="center" valign="middle" width="50%">
      <a href="docs/media/showcase/deskling-demo-original.mp4"><img src="docs/media/showcase/deskling-demo.gif" width="316" alt="Deskling 实际运行：打字、冒烟、砸键盘与待机互动"></a>
    </td>
    <td align="center" valign="middle" width="50%">
      <a href="docs/media/showcase/deskling-hero.png"><img src="docs/media/showcase/deskling-hero.png" width="316" alt="编程小伙伴与贴身信息栏的高清细节"></a>
    </td>
  </tr>
</table>

## 在桌面上怎么玩

| 持续打字，人物会升温 | 休息一会儿，和伙伴钓鱼 | 在设置页管理提醒 |
| :---: | :---: | :---: |
| <img src="docs/media/showcase/coding-buddy-rage-transparent.gif" width="260" alt="真实动作：编程小伙伴冒烟、抬手、砸键盘，透明背景"> | <img src="docs/media/showcase/coding-buddy-fishing-cutout.png" width="240" alt="编程小伙伴戴着草帽坐在船上钓鱼"> | <img src="docs/design/graphite/qa/interaction-after.png" width="150" alt="实际互动设置页面：下班提醒、伙伴能量和按键统计"> |
| 正常敲键 → 冒烟 → 砸键盘。停下后会逐渐冷却。 | 在「互动」打开钓鱼，进入桌面上的船和鱼竿场景。 | 设定下班时间、自定义名称或开始 25 分钟专注。 |

## Deskling 新增和改进了什么

| 功能 | 实现与体验 |
| --- | --- |
| **孕妈模式** | 孕周与预产期自动计算、早餐后叶酸提醒、生活提示与真实产检预约、自愿记录和本地备份；提示复用人物旁信息框。[使用与隐私说明](docs/pregnancy-mode.md) |
| **编程小伙伴** | 透明身体、分离手部和独立前臂组成一个立体风格的 2D 角色。双手跟随实际键位与鼠标目标，袖口和手部也有独立的拖动命中。 |
| **三级情绪和动作彩蛋** | 输入速度带来正常打字、持续冒烟、抬手砸键盘三档反馈。回车盖章、退格擦拭、空格跳跃，以及待机、里程碑、零食、提醒均有对应动作。可以从「互动 → 预览伙伴动作」直接试。 |
| **成长点与伙伴能量** | 统计本次和累计有效按键，获得成长点并解锁里程碑奖励。成长点可以补充能量。成长功能保存汇总次数，不保存输入内容，预览动作不增加计数或消耗成长点。 |
| **工作节奏** | 支持自定义下班提醒和 25 分钟专注。贴身信息栏间歇显示倒计时、累计按键、成长点与伙伴能量。优先贴右，空间不足时贴左，悬停行图标可以看说明。 |
| **角色选择与设置** | 重做外观、互动、系统三页，增加独立猫咪头像、易读说明和高级连接分组，界面现有九种语言可切换。 |
| **原生直播窗** | 编程小伙伴的情绪、成长动作预览和能量同步到原生直播窗，提供蓝、绿、品红幕布及本地化工具栏。HTTP OBS 源可接收打字反馈。 |
| **角色创作流程** | 开放编程小伙伴的图层规格、素材来源、接入点和测试步骤，下面的提示词可用于制作独立角色。 |

原猫咪与绘制模式、全局键鼠反馈、隐私保护、钓鱼与投喂机制、本地 MCP 和任务状态联动由 KuroCat 提供。Deskling 在这些能力上增加了人物、成长、提醒、侧栏、设置改版和直播动作同步。[查看上游项目](https://github.com/qianyiai/KuroCat)

## 创建你自己的角色

把下方方括号替换成你的设定，附上有权使用的参考图，把整块复制给能访问 Deskling 源码的 AI 编码助手。

```text
在 Deskling 中新增一个可选的插画角色，以「编程小伙伴」为实现参考。

角色 ID（唯一，全小写，可用短横线）：[例如 sleepy-artist]
中文名 / 英文名：[填写]
外观与姿态：[脸、发型、衣服、主色、表情、坐姿]
参考图与公开使用许可：[附图并注明来源和使用条件]
互动需求：[键鼠、拖拽、拖拽表情、情绪分级、待机、直播等]
目标平台与测试环境：[例如 Windows，100% 和 150% 缩放]

先读 docs/create-character.zh-CN.md 和 docs/coding-buddy-assets.json。
做同一构图和光线的真实透明 PNG：角色定稿、无键盘/鼠标/手/下前臂的身体层、
俯视手背且袖口朝上的独立手部，以及角色列表头像。非对称造型分别提供左右手。
记录原图、尺寸和实际生成提示词，检查浅色与深色背景上的透明边缘。

用新 ID 注册角色，保留编程小伙伴和旧角色。按角色配置图片、眼睛、肩膀、手腕
和身体边界。复用实时键盘、鼠标与程序化手臂，校准按键落点、抓鼠标及手臂拖拽
范围。复用正常打字、冒烟、砸键盘和冷却，尊重隐私、暂停、穿透锁及设备规则。
预览动作与按键统计、成长点消费分开。同步设置头像、各语言名称、HUD 和原生直播。

运行 npm run build 和相关原生构建。用实际窗口验证角色切换、键鼠接触、从手臂
拖动、情绪升级与冷却、HUD 避让及直播预览。保存一张干净的实际截图，列明素材、
改动文件、验证过程和仍待复验的行为。
```

编程小伙伴的真实范例包含定稿、身体层和独立手部三张透明图。新增人物还需要按造型校准肩膀和按键落点。[打开完整角色指南](docs/create-character.zh-CN.md) · [查看本例素材与实际生图提示词](docs/coding-buddy-assets.json)

## 从源码运行

Windows 已完成本地构建和界面验收。macOS、Linux 与 Android 继承原有实现，Deskling 的新增体验尚未做同范围验证。Windows 需要 Node.js、Rust MSVC 工具链、Visual Studio C++ Build Tools 和 WebView2 Runtime。[Tauri 开发环境](https://v2.tauri.app/zh-cn/start/prerequisites/)

```sh
git clone https://github.com/AEcru/Deskling.git
cd Deskling
npm ci
npm run tauri:dev
```

右键桌宠打开设置，在「外观」选择「编程小伙伴」。顶部语言菜单可以切换界面语言，文档语言由本页开头的 English 链接切换。

`npm run build` 检查 TypeScript 并构建前端，`npm run tauri:build` 生成本地桌面包。Windows x64 安装包见 [GitHub Releases](https://github.com/AEcru/Deskling/releases/latest) 或 [Gitee 国内镜像](https://gitee.com/aecru/deskling/releases)。5.1.13 起支持双源检查与同版本下载兜底，点击更新后校验 SHA-256 和大小，再运行安装程序。[更新机制与发布说明](docs/update-sources.md)。Windows 版使用独立数据目录 `%APPDATA%/Deskling`，支持与 KuroCat 并存。5.1.10～5.1.12仅支持GitHub，需手动安装一次5.1.13或更高版本才能使用Gitee兜底。

## 文档与来源

[技术说明](docs/secondary-development.md) · [验收记录](design-qa.md) · [原图与录屏](docs/media/README.md) · [MIT 许可](LICENSE)

上游版权声明保留在项目许可证。第三方图标和美术分别保留来源与许可。[Tabler Icons](src/assets/settings-icons/LICENSE) · [大肥鱼](src/assets/dafeiyu/LICENSE-MIT.txt) · [生成头像记录](src/assets/character-portraits/source.json)
