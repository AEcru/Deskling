# Deskling

**Deskling 是基于 [qianyiai/KuroCat](https://github.com/qianyiai/KuroCat) 二次开发的独立开源桌宠。** 感谢原项目贡献者提供桌宠引擎、键鼠绘制和原生集成基础。项目保留上游 Git 历史、版权声明和 MIT 许可。

[English](README.md) · [创建角色](docs/create-character.zh-CN.md) · [素材库](docs/media/README.md) · [发布页](https://github.com/AEcru/Deskling/releases)

**陪你敲键盘，会冒烟发脾气，也会提醒你下班的小伙伴。**

<p align="center">
  <img src="docs/media/showcase/coding-buddy-live.png" alt="编程小伙伴在键盘前伸懒腰的真实画面" width="360" />
  <img src="docs/media/showcase/coding-buddy-rage-detail.gif" alt="编程小伙伴头顶冒烟、抬手并砸键盘的动作特写" width="360" />
</p>

## Deskling 新增与改进

| 功能 | 在 Deskling 中做了什么 |
| --- | --- |
| **编程小伙伴** | 用透明分层原画和独立双臂实现人物桌宠。手会伸向实时绘制的键盘、鼠标，保留戴眼镜、穿连帽衫的形象。 |
| **三级打字情绪** | 正常打字、头顶冒烟、抬手砸键盘。持续输入会升温，停下来会降温，手的落点随真实键盘布局变化。 |
| **输入与陪伴彩蛋** | 回车盖章、退格擦拭、空格小跳，还有久坐待机、里程碑、零食和倒计时反馈。可以单独预览，不增加按键统计或消耗成长点。 |
| **成长点和伙伴能量** | 统计本次和累计有效按键，打字获得成长点，里程碑额外奖励。成长点可补充能量，能量影响表演状态。统计只保存汇总次数。 |
| **下班与专注提醒** | 设置目标时间和可选名称，也可启动 25 分钟专注倒计时。下班倒计时和伙伴能量各自显示。 |
| **贴身信息竖栏** | 四行两列间歇显示倒计时、累计按键、成长点和能量。优先贴右，放不下时切左，悬停显示解释并保持可见。 |
| **重做设置与角色头像** | 外观、互动、系统三页重新安排信息，统一石墨黑和青色样式。六种猫有独立头像，高级内容可展开，新增文案支持九种语言。 |
| **原生直播动作同步** | 直播窗同步新角色的成长动作和能量，提供蓝、绿、品红幕布与本地化工具栏。HTTP OBS 走原有输入流，可表现打字情绪。成长预览、能量同步适用于原生直播窗。 |
| **自制角色指南** | 以编程小伙伴为完整案例，提供可复制给 AI 的提示词、图片规格、代码接入和验收步骤。 |

<p align="center">
  <img src="docs/design/graphite/qa/appearance-after.png" alt="外观页，显示角色头像与缩放设置" width="235" />
  <img src="docs/design/graphite/qa/interaction-after.png" alt="互动页，显示下班提醒与成长统计" width="235" />
  <img src="docs/design/graphite/qa/system-after.png" alt="系统页，显示窗口、帧率及高级连接" width="235" />
</p>

<p align="center">
  <img src="docs/design/graphite/qa/desktop-left-after.png" alt="信息栏靠近人物左侧，键盘完整可见" width="310" />
  <img src="docs/design/graphite/qa/live-green.png" alt="原生直播窗绿幕与幕布切换工具栏" width="310" />
</p>

上图是开发期间的 Windows 实际运行画面，部分截图仍显示当时的 KuroCat 名称。GIF 是真实动作帧合成的特写。[素材库](docs/media/README.md) 还保留设计原型、前后对照、生图原图和采集说明。

## 继承自 KuroCat 的能力

原版猫咪和渲染模式、全局键鼠反馈、拖拽与穿透、隐私保护、钓鱼和猫条、OBS 画面源、本地 MCP 和任务联动来自 KuroCat。Deskling 在这些能力之上新增人物、成长、休息提醒、侧栏、直播同步及设置设计。

## 从源码运行

当前公开的是源码。在 Windows 验证了本文所述桌面体验。macOS、Linux 和 Android 保留上游实现，尚未进行相同范围的 Deskling 验收。

安装 Git、Node.js（含 npm）和 Rust。Windows 还需要 MSVC Rust 工具链、Visual Studio C++ Build Tools 和 WebView2 Runtime。各平台环境见 [Tauri 安装要求](https://v2.tauri.app/zh-cn/start/prerequisites/)。

```sh
git clone https://github.com/AEcru/Deskling.git
cd Deskling
npm ci
npm run tauri:dev
```

右键桌宠打开设置，在 **外观** 选「编程小伙伴」，再到 **互动 → 预览伙伴动作** 试试「打字过载」和「暴躁砸键盘」。点顶部地球图标可切换界面语言。

`npm run build` 检查 TypeScript 并构建前端，`npm run tauri:build` 按本机配置生成桌面包。当前版本提供 Deskling 发布页入口，关闭自动下载安装。Deskling 复用 KuroCat 格式的本地配置。两者使用同一个配置目录时，请先退出原版再运行 Deskling。

## 参与与资源

- [角色创建说明和可复制提示词](docs/create-character.zh-CN.md)
- [二次开发与来源说明](docs/secondary-development.md)
- [界面验收结果及未验证范围](design-qa.md)
- [推广与文档素材](docs/media/README.md)

项目保留原 [MIT 许可和版权声明](LICENSE)。第三方资源保留 [Tabler 图标许可](src/assets/settings-icons/LICENSE) 与 [大肥鱼素材许可](src/assets/dafeiyu/LICENSE-MIT.txt)。新增生成图的来源见 [人物资产记录](docs/coding-buddy-assets.json) 与 [角色头像记录](src/assets/character-portraits/source.json)。
