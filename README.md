# 人民币大小写转换

使用 Node.js 内置 HTTP 模块提供的轻量工具网页，包括人民币数字与中文大写双向转换和工期日历日计算，不需要安装第三方依赖。

## 启动

```bash
cp .env.example .env
# 编辑 .env 并替换 ADMIN_PASSWORD
npm start
```

然后访问 <http://localhost:3000>。应用会自动读取 `.env`，需要 Node.js 18 或更高版本。如需更换端口，可修改 `.env` 中的 `PORT`。

- 人民币大小写转换：<http://localhost:3000/>
- 工期日历日计算：<http://localhost:3000/calendar.html>
- 留言板：<http://localhost:3000/messages.html>

工期计算日期输入支持 `2026年12月17日`、`2026-12-17` 等格式，失焦后自动规范为 `YYYY/MM/DD`；也可使用日历选择器（默认当天）。支持日期区间、根据开始日期正排竣工日期、根据竣工日期倒排开工日期。日历天数包含开始日和结束日。

人民币转换页面会自动识别数字金额或中文大写金额并转换，最近 5 组记录保存在浏览器本地，可在页面清除。

留言仅保存在服务器 `data/messages.json`，不会在网站公开展示；该目录不会提交到 Git。每条留言会在后台记录来源 IP 和时间。默认忽略转发头；若 Nginx 与 Node.js 同机，可在 `.env` 设置 `TRUST_LOCAL_PROXY=true`，应用仅在连接来自本机回环地址时采用 `X-Real-IP`，因此 Nginx 必须覆盖而非追加该请求头。若服务器位于其他反向代理后，请保持该选项关闭，记录的 IP 可能是代理地址。留言提交前会与 Spamhaus DROP 官方公开 IPv4 网段黑名单核对；名单缓存在 `data/spamhaus-drop.json`，每 6 小时更新，更新失败时继续使用上次缓存。首次启动且黑名单尚未下载时按未命中处理。该名单只覆盖其公布的网络段，不等同于完整的滥用 IP 数据库。留言板最多保留 1,000 条或占用 100 MB；达到上限后自动移除最早留言。昵称最多 40 字，单条留言最多 2,000 字。请勿提交个人敏感信息。

管理员入口位于 `/admin.html`。在 `.env` 中设置至少 16 个字符的 `ADMIN_PASSWORD`；登录最多允许每个来源 IP 在 15 分钟内失败 5 次。生产环境应通过 HTTPS 访问（设置 `NODE_ENV=production` 会自动启用安全 Cookie；也可设置 `ADMIN_COOKIE_SECURE=true`）。登录会话保存在服务器内存中，服务重启后需要重新登录。真实 `.env` 已加入 Git 忽略规则；不要将管理员密码提交到仓库。

### Nginx 反向代理与 HTTPS

先将域名的 DNS A/AAAA 记录指向服务器，并确认防火墙允许外部访问 80 和 443 端口。安装 Nginx 与 Certbot（以下命令适用于 Debian/Ubuntu）：

```bash
sudo apt update
sudo apt install nginx certbot python3-certbot-nginx
```

创建 `/etc/nginx/sites-available/rmb-converter`，将 `example.com` 替换成自己的域名：

```nginx
server {
    listen 80;
    listen [::]:80;
    server_name example.com www.example.com;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

启用站点、检查配置并重新加载 Nginx：

```bash
sudo ln -s /etc/nginx/sites-available/rmb-converter /etc/nginx/sites-enabled/rmb-converter
sudo nginx -t
sudo systemctl reload nginx
```

申请并安装 Let's Encrypt 证书（替换为自己的域名）：

```bash
sudo certbot --nginx -d example.com -d www.example.com
```

Certbot 会为站点配置 HTTPS。生产环境 `.env` 设置 `NODE_ENV=production`，启用管理员会话的 Secure Cookie。由于此 Nginx 与 Node.js 同机，另设置 `TRUST_LOCAL_PROXY=true`；应用只会在 TCP 连接来自回环地址时采用 `X-Real-IP`。Nginx 配置必须用 `$remote_addr` 覆盖该请求头，不要将 Node.js 的 3000 端口直接暴露给公网。可用 `sudo certbot renew --dry-run` 检查证书自动续期。

## 测试

```bash
npm test
```

支持非负金额、最多两位小数，整数部分最多 16 位。
