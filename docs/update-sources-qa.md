# 双源更新验证记录 · 5.1.13

本次新增Gitee国内镜像，保持原有GitHub更新、用户点击安装、本地资料和KuroCat并存行为。

| 验证 | 结果 |
| --- | --- |
| `npm run build` | TypeScript与Vite构建通过，原有3D分包大小提示保留 |
| `cargo +stable-x86_64-pc-windows-msvc test --lib updater --locked` | 16项通过，1项显式联网测试默认忽略 |
| 显式联网测试 | 真实WinHTTP从Gitee匿名下载完整安装包，验证SHA-256与大小后删除测试文件，不执行安装 |
| `npm run verify:pregnancy` | 44项回归通过 |
| `cargo +stable-x86_64-pc-windows-msvc test --lib pregnancy --locked` | 7项通过 |
| PowerShell发布脚本语法 | AST解析无错误 |
| 发布脚本实跑 | v5.1.10镜像安装包、校验文件匿名验证成功，tag指向已有公开提交后激活正式版 |
| 原始照片 | 三张原始参考照片及角色中间稿均被忽略，不纳入源码上传 |
| 审查 | 连续三轮全链路只读复核通过，无需修改的新实质缺陷 |
| 本机安装 | 5.1.13 NSIS安装返回0，原安装目录更新后后台启动 |

覆盖独立元数据、正式版过滤、两源版本不一致、GitHub同版优先、失败切换、四项身份不一致拒绝备用下载、大小限制、SHA、安装前重查和发布标签绑定。没有修改系统代理或关闭网络来制造故障，也未发布虚假更高版本触发真实升级。

本次Windows x64安装包为`Deskling_5.1.13_x64-setup.exe`，36,753,459字节。SHA256：

```text
2d4ab8240d3fe2eb474db15dcecd659b65bdef7efde1326f1e3a9a04977ec8c7
```

维护者脚本会对每个新版本重新进行匿名完整下载验证，随后才激活正式版。上传源码不会自动同步另一个平台的Release附件；本次Gitee上传不改写GitHub发行版。

macOS/Linux自动安装未启用，也未进行旧版Windows实机验证。应用仍需用户点击更新；账户凭据不会进入应用。详情见[更新机制与发布说明](update-sources.md)。
