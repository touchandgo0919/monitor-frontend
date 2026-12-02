# Monitor Frontend

VPS Monitor 的无构建步骤静态前端。`static/index.html`、`static/app.css`、`static/app.js` 和 `static/world.svg` 由后端从同一域名提供。浏览器通过 `/api/me`、`/api/nodes`、`/api/tasks` 获取管理员会话、实时指标和定时任务数据。

## 界面

- 默认地图模式，另有列表模式；状态、分组、搜索和排序在两种模式下共用。
- 顶部横排显示五台机器的状态、CPU 与内存；点击卡片会高亮地图位置。
- 地图按城市聚合。同城两台机器共用一个标记，标记中的数字为当前筛选结果中的机器数。重复点击标记可轮流选中该城市的机器；键盘 Enter/空格也可操作。
- 地图城市参数卡显示每台 VPS 的 CPU 核数、内存和磁盘总量，以及 CPU、内存、磁盘实时占用。点击参数卡可选中机器；手机屏幕只显示当前选中城市的参数卡。
- 参数卡与对应的城市标记之间有连线，选中城市的连线会高亮。
- 节点卡片的「任务」按钮打开 systemd timer / cron 状态对话框。
- 每 10 秒刷新指标；手机宽度下节点卡可横向滚动。

世界地图来自 [Natural Earth 1:110m Admin 0 Countries](https://www.naturalearthdata.com/)，公有领域。标记代表机房城市的近似位置，不提供服务器的精确位置。

## 认证桥

`home-auth-bridge.html` 应部署在 Home 站点同源路径 `/vps-auth-bridge.html`。它读取当前 Home 会话并把 Token 发给监控站点验证。只有后端向 Home 的 `/api/auth/session` 成功确认 `admin` 或 `platform` 角色后，监控站点才会建立自己的 HttpOnly 会话。不要把 Token 写入源码、URL 或构建产物。

## 本地检查

```sh
node --check static/app.js
```

静态文件可直接查看源代码，但完整登录与指标显示依赖后端及 Home 认证服务。改动 CSS/JS 后，使用浏览器检查桌面与手机布局，并验证地图、列表、筛选、同城标记切换和定时任务弹窗。
