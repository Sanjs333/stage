# 小剧场作者发布服务

维护者为全部作者配置一次。读者仍在原来的「订阅管理」添加链接。未配置服务时，「创作与订阅 → 我的发布」可保存草稿、编辑内容。需要文件时请使用原有的剧场导出功能。

## 启用在线发布

1. 选择独立的 HTTPS Worker 域名，不和其他应用共享。以下命令在仓库根目录执行。先用 Cloudflare 账号登录，部署尚未设置密钥的服务取得域名。此时授权接口暂不可用。

~~~powershell
Set-Location src/parts/publisher
npx wrangler@4 login
npx wrangler@4 deploy
~~~

2. 在 GitHub 的 Developer settings → OAuth Apps → New OAuth App 创建应用。主页使用项目地址，Authorization callback URL 使用 Worker 的完整地址加上 /callback。示例为 `https://mini-stage-publisher.example.workers.dev/callback`。仅申请 gist 权限，涉及作者全部公开和未列出的 Gist。
3. 使用下面的交互式命令分别录入应用 ID、客户端密钥和独立的高强度随机密钥（至少 32 个字符）。后者可用密码管理器生成。不要将这些值写入仓库、前端、聊天或日志。轮换 COOKIE_SECRET 会使所有已连接的浏览器需要重新授权。

~~~powershell
npx wrangler@4 secret put CLIENT_ID
npx wrangler@4 secret put CLIENT_SECRET
npx wrangler@4 secret put COOKIE_SECRET
Set-Location ../../..
~~~

4. 把 src/parts/36-publisher.js 开头的 STAGE_PUBLISH_ORIGIN 设为上述 HTTPS 域名，含协议，不含路径及末尾斜杠。运行构建和回归检查。

~~~powershell
npm run build
npm run check
node --test src/parts/test-stage-updates.mjs scripts/test-stage-panel.mjs scripts/test-stage-usage.mjs
~~~

5. 发布脚本前，用测试账号在真实酒馆里新建无隐私内容的合集，允许弹窗并授权。复制链接，在另一账号添加订阅。原作者新增一条和修改一条后推送，读者检查更新，确认原链接有效。再手动改动测试 Gist，检查旧版本推送被拦截。分别验证移动端和桌面端的授权、取消、断开及再次连接。

## 数据范围与限制

- 酒馆的同源窗口隔离可以保持开启。脚本和发布窗口通过 Worker 的 PAIRS 绑定（Durable Objects）临时配对，使用同一域名的 HTTPS 和 WSS。部署时保留 wrangler.toml 中的绑定和迁移配置，无需自建中转服务器。配对等待约 30 秒，操作限时 10 分钟。连接时会发送酒馆来源和操作摘要，发布正文在确认或匹配信任记录后传输。中转不保存正文，请勿记录请求头、配对信息或消息内容。
- 授权窗口使用独立站点 Cookie，最长七天。GitHub 令牌经加密封装，仅由 Worker 处理。发布服务会接触所选文件正文。不要开启请求体、授权回调参数或 Cookie 日志。断开连接只清理当前浏览器。彻底撤销需在 GitHub 设置的 Applications 中撤销此应用。
- 选中信任后，当前浏览器在 24 小时内允许同一酒馆来源、GitHub 账号及指定文件的连续更新。共享酒馆、安装了不可信脚本或多人共用设备时不要勾选。移除条目与修改发布范围仍要求确认。
- 每个新合集创建一个未列出的 Gist，拥有链接即可查看，历史版本可能持续可读。仅接管本人名下小剧场导出的非空 JSON 文件。更新沿用原文件名和公开状态，保留同一 Gist 中的其它文件。解除关联不会删除云端内容。云端删除由作者在 GitHub 完成。
- 单个合集暂限 950000 字节。发布前读取版本，写入后回读校验。版本检查与写入有时间差，同一合集请避免多端同时推送。若首次上传后网络中断，先通过「关联已有发布」检查云端，避免重复创建。核对云端版本不会自动合并正文，请先保留想保留的改动。
- 发布选项默认不含角色信息。勾选角色绑定后，仅发布所选剧场绑定的角色、生日日期、通用及各年份的文字或 HTML 祝福，可另外勾选 IP 分组。生日解锁只影响剧场内的展示，持有链接的人可提前阅读文件中的内容。推送时请核对数量，尤其是关联已有合集或更换设备后。
- 读者仍按现有订阅规则拉取。删除条目不删除已导入副本。正文或标题没有变化时，旧读者端可能跳过仅标签、简介等变化的条目。
- 没有公共目录、读者账号或作者使用量统计。
