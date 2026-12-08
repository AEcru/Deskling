# 制作与发布独立角色包

此流程用于当前支持角色库的 Deskling 客户端。作品先加入公开目录，用户再输入编号导入；发布角色包不会自动给所有用户安装角色。

## 1. 准备作品

参考 [完整创作提示词](create-character.zh-CN.md)。分层角色需要透明 PNG 身体、左右手或前肢，可选独立前臂，以及相对坐标定义。沿用当前 `IllustratedCharacter` 的数据结构，图片地址改成包内 PNG 文件名，移除 `id`。客户端根据编号生成运行时 ID。

不要把新的角色静态登记到 `src/builtinCats.ts`、`src/illustratedCharacters.ts` 等内置列表。未来新作品的图片放进 `characters/`，不会被 Vite 导入并编译到 EXE。

## 2. 创建构建配置

配置是本地制作输入，`assets` 的值为相对于配置文件的真实图片路径：

```json
{
  "schemaVersion": 1,
  "code": "artist/silver-cat",
  "version": "1.0.0",
  "engine": "layered-2d-v1",
  "builtinId": null,
  "name": "Silver Cat",
  "names": { "zh-CN": "银灰猫", "en-US": "Silver Cat" },
  "author": "Artist",
  "license": "Your actual asset license",
  "portrait": "body.png",
  "assets": { "body.png": "art/body.png", "hands.png": "art/hands.png" },
  "appearance": "Replace with the complete calibrated appearance object"
}
```

上面的 `appearance` 是说明用占位，不能直接通过校验。完整可运行结构见 [lucky 示例清单](../characters/aecru/lucky/1.0.0/character.json)：`body/aspect/photographic/hands/shoulders/eyes/nose/mouth/chin/head/bodyZone/headPivot/handWidth/handHeight` 为必填，可选 `forearms/armProfile/limbFallbackColor/blink`。锚点归一化为 0–1；精灵裁切使用整数像素，不能超出图片。`aspect` 应等于身体图宽高比。

## 3. 构建并校验

在项目根目录执行：

```powershell
node scripts/character-pack.mjs build --config path/to/character-config.json
node scripts/character-pack.mjs verify
node scripts/verify-character-library.mjs
```

工具计算文件尺寸、大小与 SHA-256，写入 `characters/作者/角色/版本/`，最后更新 `characters/index.json`。同版本内容不可改；更新图片或锚点时提高三段版本号，例如 `1.0.0` → `1.0.1`。同编号不能更换引擎或旧内置 ID。

维护者可导出现有分层角色作为制作参考：

```powershell
node scripts/character-pack.mjs export --builtin lucky-tabby --code artist/my-cat
```

导出只是复用既有资源的技术示例，不代表获得新的版权。`builtin` 子命令仅供维护者发布 `aecru/内置ID` 的旧资源启用清单，不能用它制作第三方新形象。

## 4. 发布到 GitHub 与 Gitee

1. 提交角色目录和 `characters/index.json`，同时附资源来源、真实许可与透明预览。第三方创作者向 Deskling 仓库提交 PR，由维护者确认作者命名空间没有被占用。
2. 维护者校验后同步两个仓库的 `main`。先确保 PNG 与 manifest 可公开下载，再让索引指向新版本；不删除旧版本目录。
3. 两站相同编号、相同版本必须使用完全一致的文件。冲突会被客户端拒绝，避免下载到来源不明的内容。
4. 使用支持角色库的客户端输入编号，验证首次导入、切换、再次导入、更新与移除。

角色包不要求创建 GitHub/Gitee Release，也不要求重新发布 EXE；新客户端能力仍通过应用版本更新提供。仅上传到自己的任意仓库尚不能被当前目录自动发现，需合入受信任的双源目录。

## 可直接交给 AI 的打包提示词

```text
请在当前 Deskling 项目中为我制作可手动导入的独立角色包。
角色编号：<作者/角色，小写，唯一且后续版本沿用>
角色名称与多语言名称：<填写>
参考图与使用授权：<填写>
作者与资源许可：<填写真实信息>

先阅读 docs/create-character.zh-CN.md、docs/character-package-authoring.md、
scripts/character-package-schema.mjs 和 characters/aecru/lucky/1.0.0/character.json。
生成透明 PNG 身体与独立左右手/前臂，校准归一化锚点和像素裁切。
配置 engine=layered-2d-v1、builtinId=null，不修改内置角色注册列表，
不新增可执行代码、脚本或生产依赖。复用现有动作：键鼠、拖动、待机和情绪反馈。
用 character-pack.mjs build 生成独立版本目录和索引，执行 verify 与正式校验脚本。
相同版本不可覆盖，更新时递增版本；保留参考图、生成提示词与透明预览。
先给出可审查的角色目录与校验结果；有明确发布授权时同步 GitHub/Gitee。
说明用户在外观→角色库输入什么编号，不得默认加入所有用户的 EXE。
```
