# GitHub 与 Gitee 双源更新

Deskling 基于 [KuroCat](https://github.com/qianyiai/KuroCat) 二次开发。Deskling 的更新只使用自己的两个仓库，不读取上游版本。

| 来源 | 地址 | 用途 |
| --- | --- | --- |
| GitHub | [AEcru/Deskling](https://github.com/AEcru/Deskling) | 原有主仓库与发行版 |
| Gitee | [aecru/deskling](https://gitee.com/aecru/deskling) | 国内镜像，独立提供版本、安装包和校验信息 |

## 用户如何更新

Windows 5.1.13开始同时检查两个来源的正式发行版。优先选择可安装的新版本；版本一致时优先GitHub。一边失败或超时不会阻止使用另一边。界面的版本号表示本机版本，并不表示服务器已经发布同版本。

5.1.15起，发现新版后设置顶部持续显示版本与「立即更新」，底部更新按钮也会同步突出。菜单初始化及再次打开时自动刷新（5分钟节流），后台原有检查和桌宠提示继续运行。没有新版本时不占用顶部空间；下载、校验与安装中禁用重复操作。网络失败保留已知可用版本，用户仍可手动重试。

发现新版本后，用户再次点击更新才下载和安装；不会在后台无确认安装。下载失败时，重新查询另一来源的**同版本**发行版，只有版本、文件名、SHA-256和字节数全部一致才切换下载。不会用更旧版本或“看起来差不多”的安装包替代。

校验失败、不完整、超出公布大小或来源不匹配的安装包不会运行。下载成功并验证后继续原有NSIS安装、释放实例锁和重启流程。用户资料保持原有本机目录。

5.1.10～5.1.12仅支持GitHub。使用这些版本的国内用户，需要先从Gitee手动安装一次5.1.13或更高版本，之后才具有Gitee兜底能力。GitHub只同步代码、未创建Release时，旧版本不会发现新包。

## 维护者如何发布

两个平台必须使用**同一个构建产物**。Git代码同步不会自动同步Release附件。安装包放Release附件，不能加入Git；原始用户照片、运行缓存和临时待办不公开。

1. 更新版本，构建Windows x64安装包，运行相关验证。
2. 将对应源码提交推到要发布的平台。保留上游历史、MIT许可及来源说明。
3. GitHub创建同版本正式Release，上传安装包及校验文件，确认资产digest可用。
4. Gitee使用下面脚本。脚本先创建预览版，上传安装包及SHA256SUMS，无凭据匿名下载验证，再最后将发行版设为正式并写入更新元数据。
5. 从两个平台匿名检查版本和下载。只有完成发布的来源才可提供该版本更新。

使用PowerShell 7；凭据只通过当前进程的 `DESKLING_GITEE_TOKEN` 环境变量传入，不放进脚本、仓库、远程URL或应用。请通过自己的安全凭据管理方式设置，使用后清除。

```powershell
./scripts/publish-gitee.ps1 `
  -Version 5.1.13 `
  -InstallerPath <安装包绝对路径> `
  -Commit <已经推送到Gitee的40位提交SHA> `
  -NotesPath <可选的发布说明文件>
```

脚本可继续未完成的预览版；对已正式发布的版本拒绝覆盖。需要更换安装包时发布新版本，避免相同版本、相同文件名却对应不同内容。

### Gitee校验元数据

Gitee的Release基础资产列表不提供与GitHub相同的digest及大小，因此发布脚本在该Release说明中写入机器可读标记：

```text
<!-- deskling-update
{"version":"5.1.13","assets":[{"name":"Deskling_5.1.13_x64-setup.exe","sha256":"<64位SHA256>","size":1234567}]}
-->
```

程序从Gitee独立读取它，并与同一Release的仓库下载URL绑定。应用中不携带任何Gitee/GitHub账户凭据。该校验保证文件与受信仓库元数据一致，不替代代码签名；仓库维护权限应由维护者妥善保管。

## 验证与边界

`cargo +stable-x86_64-pc-windows-msvc test --lib updater --locked`运行离线更新测试。显式联网验证可运行：

```powershell
cargo +stable-x86_64-pc-windows-msvc test --lib updater::sources::tests::live_gitee_metadata_and_native_download --locked -- --ignored
```

该联网测试匿名下载并校验安装包，随后删除测试文件，**不会安装或运行下载的程序**。macOS/Linux沿用手动更新方式，本次双源自动安装只针对Windows x64。

本次结果与未覆盖范围见[5.1.13验证记录](update-sources-qa.md)。
