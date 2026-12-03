# Graphite 真实窗口验收

final result: passed

结论限定于本机 Windows 已采集的页面与下列交互。此次用户明确授权操作真实窗口，替代上一轮仅构建、由用户点击测试的边界；不等同于跨平台发布认证。

## 真源、尺寸与状态

- 真源：`docs/design/graphite/` 中 `appearance.png`、`interaction.png`、`system.png`、`live.png`、`desktop-column.png`。旧 `desktop.png` 仅留作历史记录。
- 原型是生成位图，没有可查询的 CSS viewport。三页源图约 882/883 × 1781–1783 px；按宽 298 px 等比缩至约 602 px 高。
- 实装原生菜单为 298 × 608 CSS px，Sky 提供同尺寸逻辑截图；初始 150% DPI 下约 447 × 912 物理像素。未将 445 px 参考截图当作 CSS 宽度扩窗。
- 直播实装为 420 × 440；直播和桌面对照按同高 440 px 保持比例。原型透明背景与真实幕布状态分开说明。
- 三页正式截图：中文、编程小伙伴、41% 大小、100% 不透明度。实际统计和已到期提醒与原型示例数字不同，未伪造数据。
- 人物和键盘以用户确认的正式资产为准，不替换成原型重绘变体。

## 同图对照证据

以下路径均在 `docs/design/graphite/qa/`，每张 compare 将原型和实装放在同一图中判断。

| 表面 | 实际截图 | 对照图 |
| --- | --- | --- |
| 外观 | `appearance-after.png` | `appearance-compare.png` |
| 互动 | `interaction-after.png` | `interaction-compare.png` |
| 系统 | `system-after.png` | `system-compare.png` |
| 直播 | `live-after.png` | `live-compare.png` |
| 信息栏 | `desktop-left-after.png`、`desktop-column-after.png` | `desktop-compare.png` |

局部：`header-focus-compare.png` 核对头像、语言、关闭和导航；`desktop-tooltip.png` 核对真实悬停说明。
桌面对照为已观察到的左侧状态，原型为右侧示例；用于核对角色、四行两列和遮挡，不单独作为跨显示器边缘测试证据。直播样式截图与新增动作验证分别留存。

## 比较与修正记录

| 发现 | 修正 | 复验证据 |
| --- | --- | --- |
| P2：头像缩成全身，重复轮廓不易辨认 | 人物裁切头部；六种猫分别生成透明头像；大肥鱼复用真实素材；自定义覆盖保留回退 | `appearance-before.png` → `appearance-after.png`、`portrait-assets.png` |
| P2：语言受旧 62% 限宽，捕获按钮截断，退出折行 | 清除继承限宽，修正页脚单行与最小宽度 | `appearance-before-compare.png`、`header-focus-compare.png` |
| P2：重复捕获入口、首屏过于松散 | 保留带字入口与平台诊断；快捷工具移系统；滑杆移动原节点紧凑排列 | 三页 `*-compare.png` |
| P2：互动页重复状态和说明 | 提醒状态并入标题，名称／专注可展开，统计采用图标和短标签 | `interaction-before.png` → `interaction-after.png`、`interaction-reminder-options.png` |
| P2：德语导航省略、长词撑出横向滚动条 | 调整导航和短文案，网格允许长词换行，数值底部对齐 | `system-de-before.png` → `system-de-after.png`；`interaction-de-before.png` → `interaction-de-after.png` |
| P2：展开区残留旧绿按钮，数值选择器未命中 | 统一钓鱼、投喂、材质、数值和音量状态，保留停止语义色 | `appearance-cat-details.png`、`interaction-food.png`、`interaction-audio-privacy.png` |
| P2：直播正文与无障碍名称混用硬编码语言 | 接入现有语言加载和切换；保留原生窗口识别标题 | `live-after.png`、`live-green.png`、`live-magenta.png` |
| P2：空名称收起后可能无法聚焦校验 | invalid 时展开字段，纯空白先 trim 再校验 | `interaction-validation.png`；实际测试空字符串和纯空格，未保存无效提醒 |
| P2：直播缺少新人物热度、成长预览和能量 | 真实按键接本地热度；原生直播独立订阅、去重、暂停及清理 | `docs/media/captures/rage-take-03/` 六帧及 `docs/media/showcase/coding-buddy-rage-detail.gif` |

修正前截图和采集未完成的 take 均留存；普通动作未标成暴躁成果。最终同图比较已复核，不用构建成功代替视觉验收。

## 五项视觉复核

- 字体：实际观察中文、英文及德语，标题、正文和数值分层；德语不再横向溢出。源图字体是生成图形，实装保留原项目系统字体、真实文本和系统抗锯齿。
- 排版：原生宽度保持，头部／导航／页脚稳定，分组明确、展开可滚动。系统保留真实功能，默认折叠高级连接，不复制原型里未实现的第二个快捷键等示意能力。
- 色彩：不透明石墨底、青色操作、荧光绿当前导航统一；危险操作保留语义色；成长开启圆点采用深色，提高轨道辨识度。
- 图片：确认人物原图保留，头像清晰，六张运行时 WebP 总计约 48 KB；菜单不初始化额外渲染引擎；功能图标使用本地 Tabler。
- 文案：未见内部 growth.* 键；能量说明与下班时间区分。九语言 settingsUi 各 39 个 key 和占位符一致；短说明配合可展开详细规则。

## 实际交互与链路检查

- 外观：完整首屏、滚动装扮区、旧黑猫渲染模式／项圈／名牌／材质已查看，恢复编程小伙伴；控件移动保留原节点、ID 和监听。
- 互动：查看统计、能量、开关说明、动作、规则、钓鱼、投喂、表情、键盘、声音和隐私区。隐私设置只查看，未切换。
- 音量实测 100% → 80% → 100%，显示及持久化已恢复。
- 表单实测空名称收起后提交、纯空格提交，均展开并聚焦提示；未发起有效提醒保存，原提醒保持。
- 国际化：实测中文、英文和德语后恢复跟随系统，标签、图标、按钮保留；其余六种语言核对结构与词条，未逐页手动切换。
- 系统：展开启动、快捷键和高级连接，滚动查看 AI、OBS、直播；未触发提权、自启、更新安装或桌面快捷方式创建。
- 信息栏：观察左右两种状态；真实悬停出现完整说明并保持显示，键盘未被底部横条遮挡。
- 直播：实测三种幕布和关闭，恢复蓝幕及关闭状态；新增预览采到真实冒烟、抬手、落手。
- 动作 GIF 为真实窗口上部特写，记录裁切、原始帧和采样时间，无插帧、无虚拟按键或成长点修改，不作为动画帧率基准。
- 直播联动内存脚本覆盖暂停初始快照竞态、serial 去重和不补播、隐私／角色阻断、隐藏、能量到期和清理；未写测试文件。

## 验证命令与保留边界

- npm run build：TypeScript／Vite 通过；原项目仍有 500 kB chunk 提示，未增加生产依赖。
- git diff --check：通过，只有 LF／CRLF 提示。
- 本轮未改 Rust 原生逻辑，没有重复上一轮原生完整测试。
- 真人拖拽、跨显示器边缘：自动化遇透明窗口命中及快速注入限制，未作完整通过结论，保留人工验收。
- HTTP OBS：真人按键热度使用既有 SSE；未增加成长预览／能量 HTTP 广播，未测试外部 OBS 软件录制。
- 提权、开机启动、息屏、多平台和全部缩放组合未实际全面触发；直播息屏策略保持原行为。
- 有状态消费没有重复执行，原角色、大小、语言、音量、直播和隐私配置已恢复。

## 适配与素材入口

实际数字、未实现的示意快捷键、人物键盘重绘、透明直播背景及角色专属装扮按真实能力处理。高级连接保持可展开层级，长外语允许增加滚动高度。上述是明确记录的适配，不声称逐像素完全一致。

本轮范围未留下需要继续修复的 P0／P1／P2 视觉问题；系统页更紧凑的排列等 P3 可后续打磨。完整素材入口：[docs/media/README.md](docs/media/README.md)；来源说明：[docs/secondary-development.md](docs/secondary-development.md)。
