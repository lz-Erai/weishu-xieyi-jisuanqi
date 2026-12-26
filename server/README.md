# TACT 终端推演 · 好友 Halo 接入适配层

本目录是 TACT 的 aiohttp 网关适配层。GitHub Pages 上是独立的纯静态 TACT（搜索入口/离线备份）；正式在线入口使用好友的 Halo 站点，挂在 `/tact/` 子路径下。

## 路由与功能

- `/`：TACT 大厅。注入 `entry.js`，登录后把通行证名字绑定到 Halo 账号的 `displayName`；游客保留本机自定义通行证。
- `/terminal`：账号中心。登录用户可上传/恢复/删除通行证云存档、提交反馈；管理员可发布公告、处理反馈、查看计数。每个账号保留一条云存档，字段为昵称（来自 Halo 账号显示名）、最多两项盟约、干员、皮肤和配色（北京时间）。
- `/console/`、`/uc/`、`/login`：转发到好友 Halo 的后台/个人中心/登录页。
- `/privacy.html`：在线版隐私说明；`/privacy-static.html`：静态站点隐私说明；`/disclaimer.html`：免责声明。
- `/robots.txt`、`/sitemap.xml`：由网关从站点根目录返回。
- 已撤销的试验功能（阵容同步、玩家排行榜、干员/盟约数据目录）不提供界面与接口。

## 部署环境

不再自带或依赖本项目的 Halo；账号由好友 Halo 提供。启动示例（值按实际部署替换）：

```bash
TACT_PORT=18392 \
TACT_DATA=/srv/tact-data \
TACT_BASE_PATH=/tact \
TACT_PUBLIC_ORIGIN=https://halotest.neetlord.top \
TACT_HALO_URL=https://halotest.neetlord.top \
TACT_HALO_AUTHORIZATION='Basic ...' \
PYTHONPATH=/path/to/aiohttp \
python3 server/app.py
```

- 好友站点需要把 `/tact/` 反代到网关内部根路径（`proxy_pass http://网关地址:端口/;`，保留 Host 与 `X-Forwarded-Proto`，并转发 Cookie/Set-Cookie）。网关内部路由仍为 `/`、`/terminal`、`/tact/{action}`；`TACT_BASE_PATH=/tact` 负责生成带前缀的入口脚本与前端接口。
- `TACT_HALO_AUTHORIZATION` 仅用于测试站前面的 HTTP Basic 门锁；只通过服务器环境变量注入，不写入仓库。
- `HALO_PORT` 仅用于本地/内部测试的 Halo 地址；线上请直接设 `TACT_HALO_URL`。
- 网关默认只监听 `127.0.0.1`，由好友的 OpenResty/Nginx 提供 HTTPS 与 `/tact/` 反代；不要把内部端口直接裸露公网。

## 数据与隐私

SQLite 数据目录由 `TACT_DATA` 指定（`tact.sqlite`、`home.html`、图片缓存）。`/privacy.html` 说明 Halo 账号、云存档、反馈与公告的数据范围；`server/privacy.html` 不包含任何口令或私钥。正式上线前由部署方确认 HTTPS、备份与访问策略。
