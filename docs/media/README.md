# 展示与文档素材

这里是后续推广文章、README 和功能说明的素材入口。图片保留原文件，不把设计稿当作运行截图。完整文件清单、尺寸和 SHA-256 见 [manifest.json](manifest.json)。

## 可直接选用的真实素材

| 内容 | 文件 | 适用说明 |
| --- | --- | --- |
| 首页完整演示 | [deskling-demo.gif](showcase/deskling-demo.gif) | 约 37 秒完整视频直接转 GIF，原画幅、原背景、20 帧/秒；打字、冒烟、砸键盘、待机和侧栏变化 |
| 原始演示视频 | [deskling-demo-original.mp4](showcase/deskling-demo-original.mp4) | 用户提供的原 MP4，316 × 240，36.8 秒，保留音轨及原文件字节 |
| 外观设置 | [appearance-after.png](../design/graphite/qa/appearance-after.png) | 角色头像、大小、透明度和耳机；真实 Windows 窗口 |
| 互动设置 | [interaction-after.png](../design/graphite/qa/interaction-after.png) | 提醒、按键、成长点、能量与信息栏 |
| 系统设置 | [system-after.png](../design/graphite/qa/system-after.png) | 显示、性能、启动及高级连接入口 |
| 高级连接与来源说明 | [system-connections.png](../design/graphite/qa/system-connections.png) | AI、OBS、独立直播窗及上游署名 |
| 完整人物互动瞬间 | [coding-buddy-live.png](showcase/coding-buddy-live.png) | 真实直播窗口，蓝幕背景，伸懒腰瞬间 |
| 高清角色图 | [deskling-hero.png](showcase/deskling-hero.png) | 用户选定的透明展示图，保留附件原文件 |
| 暴躁动作透明 GIF | [coding-buddy-rage-transparent.gif](showcase/coding-buddy-rage-transparent.gif) | 真实冒烟、抬手、落手动作；原帧序和逐帧时长保留 |
| 暴躁动作分帧 | [coding-buddy-rage-frames.png](showcase/coding-buddy-rage-frames.png) | 适合文章说明动作过程 |
| 信息栏与悬停说明 | [desktop-column-after.png](../design/graphite/qa/desktop-column-after.png)、[desktop-tooltip.png](../design/graphite/qa/desktop-tooltip.png) | 四行两列及按键统计说明 |
| 左侧信息栏状态 | [desktop-left-after.png](../design/graphite/qa/desktop-left-after.png) | 实际观察到的左侧布局；不单独作为跨屏测试结论 |
| 英文与德语界面 | [外观德语](../design/graphite/qa/appearance-de-after.png)、[互动德语](../design/graphite/qa/interaction-de-after.png)、[系统德语](../design/graphite/qa/system-de-after.png) | 英文截图同目录，属于较早验收版本；德语截图含长文案复验 |

原生菜单截图为 298 × 608 逻辑像素，直播窗口为 420 × 440。它们是实际运行采集，不是高清概念渲染。GIF 保留原采样节奏、无补帧，不用于评价动画帧率。裁切与时间信息见 [动作元数据](showcase/coding-buddy-rage-detail.json)。

[原蓝幕 GIF](showcase/coding-buddy-rage-detail.gif) 保留用于采集对照。[透明版处理记录](showcase/coding-buddy-rage-transparent.json)记录色键与逐帧时长。

首页演示直接将完整 MP4 转成 GIF，保留原始画面及播放速度，未使用截图拼接、裁切或扣底。 GIF 按原生 316 像素宽显示，使用逐帧调色板及误差扩散改善色彩；GIF 仍有颜色量化损失，原始色彩以 MP4 为准。GIF 不带声音，原 MP4 保留音轨。处理参数见 [演示记录](showcase/deskling-demo.json)。首屏徽章及导航图标为项目内静态 SVG，见 [readme/](readme/)，不依赖远程徽章服务。

## 玩家截图与透明底展示图

- [信息栏原截图](captures/user-desktop/coding-buddy-status.png)、[冒烟原截图](captures/user-desktop/coding-buddy-smoke.png)、[钓鱼原截图](captures/user-desktop/coding-buddy-fishing.png) 均保留原始文件。
- [信息栏透明展示图](showcase/coding-buddy-status-cutout.png) 与 [钓鱼透明展示图](showcase/coding-buddy-fishing-cutout.png) 使用内置 ImageGen 扣底。生成过程会改变少量像素细节，界面核对请查看原截图。处理提示词见 [记录](showcase/user-cutouts.json)。

## 设计稿、对照与形象原图

- [五场景设计原型](../design/graphite/)：ImageGen 原型，包含外观、互动、系统、直播及最新竖栏；旧 `desktop.png` 仅作历史记录。
- [实际截图与前后对照](../design/graphite/qa/)：保留修正前、修正后、局部放大、展开区、语言和校验截图。`*-compare.png` 同时包含原型与实装，不能作为纯运行截图。
- [六种猫的完整 PNG 原图](source/character-portraits/)：单独生成的透明头像。运行时 WebP 与完整生成提示词见 [资源来源](../../src/assets/character-portraits/source.json)。
- [已确认的人物原图](../../src/assets/coding-buddy.png)、[身体层](../../src/assets/coding-buddy-body.png)、[手部层](../../src/assets/coding-buddy-hand.png)：复用正式项目资产，避免重复副本。
- [人物资产来源](../coding-buddy-assets.json)、[原型提示词](../design/graphite/prompts.json)、[界面验收记录](../../design-qa.md)。

## 原始采集与本地参考

[captures/](captures/) 保留全部已落盘动作帧和采样记录。`rage-take-03` 是实际暴躁动作；其他 take 为普通动作、眨眼或未完成采集，具体以各目录 `take.json` 为准，不能误标为暴躁演示。

`local-only/` 保留带本机工作背景的桌面原始截图，以及本次对话中仍可读取的参考附件及清单。此目录已单独忽略 Git，作为本地原始资料留存；公开素材使用上方已整理的截图与生成资产。

后续新增素材应使用明确的功能名称，保留原图，并注明实际截图、设计稿或生成资产及其版本。原有 KuroCat 和第三方资源来源说明继续保留，参见 [二次开发说明](../secondary-development.md)。
