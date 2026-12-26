# TACT 1.1.3 独立预览

本目录是服务器适配层。原静态页面和离线包保持可独立使用。门户和 Halo Console 共用 Halo 会话，由服务器向独立 Halo 实例核实身份与 super-role。不要将本服务对公网开放。

- / 大厅。服务端只在响应中注入 entry.js，启用原有 WeishuHalo 入口；登录后把 Halo 账号的 displayName 绑定到大厅通行证名字（只读，本地缓存同步），上传时服务器以后端账号显示名为准。
- /terminal 玩家存档、公告和反馈。管理员多出发布、处理、计数入口。保存只含昵称（来自 Halo 账号显示名）、两项盟约、干员、皮肤和颜色。反馈带账号名，公告在此页公开显示。时间为北京时间。已撤销临时试验的阵容同步、玩家排行榜和干员/盟约数据目录，不提供对应接口。
- /console/ 原生 Halo 后台，/uc/ 个人中心。账号由 Halo 管理。
- 本机运行 preview.ps1，需已有独立 TACT-preview 工作目录、工坊现有 Java 21、Halo 2.28.1 以及独立安装的 aiohttp 3.14.5。访问 http://127.0.0.1:18190/terminal 。
- 云预览仅经 SSH 本地转发 18390 到同端口，访问 http://127.0.0.1:18390/terminal 。云端和本地账号、数据库隔离。没有配置 DNS 或公网反向代理。
- 正式域名 `https://tact.neetlord.top/`：由 1Panel OpenResty 的 80/443 反代到 `127.0.0.1:18390`；网关启动时设 `TACT_PUBLIC_ORIGIN=https://tact.neetlord.top`，guard 同时接受正式域名与本地隧道 Host/Origin；Halo external-url 同步为正式域名。`/robots.txt` 与 `/sitemap.xml` 由网关从站点根返回。上线前需先让 `tact.neetlord.top` 的 A 记录指向小服务器、完成 HTTPS 证书与反代配置。

云端 /srv/tact-preview/ 下的 launch-preview.sh 位于 server/，用于核对本次固定的网页包和 jar 后启动。需预先备齐 site.tar、halo-2.28.1.jar、server/、lib/。容器只复用现有镜像的 Java 21 运行时，单独运行社区版 jar，端口 18391。网页是独立的临时 systemd 单元 tact-preview-web，运行时目录 web/，数据目录 /var/lib/tact-preview。数据库使用 H2 和 SQLite，仅用于预览。主机重启后需再次执行启动脚本。停止预览用 systemctl stop tact-preview-web 和 docker stop tact-preview-halo。禁止清除数据目录或修改其他站点。

隐私说明：`/privacy.html` 由 `server/privacy.html` 提供，专门说明 Halo 可选账号、云存档、反馈与管理员公告；静态站点根目录的 `privacy.html` 仍面向离线/GitHub Pages 的纯静态版本。网关生成首页时会把页脚「本机数据与隐私」段落替换为在线预览版本，并链接到云端隐私说明。改动后重启网关，检查 `/` 的页脚与 `/terminal` 的隐私链接。

正式发布前还需设置真实管理邮箱、更新预览口令、安排 HTTPS 和域名、数据库迁移与备份、完成正式版隐私声明及权限测试。当前网关只做预览，未支持 WebSocket、大文件上传或公网代理。没有接入阵容云同步、排行榜或游戏数据发布。更新静态包时需重新核验哈希、素材数量与独立目录，不直接覆盖旧包。
