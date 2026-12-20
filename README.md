# Cloudflare 免费房间号中继部署说明

部署后，异地两位玩家只需要在游戏里按 `F11` 点击【联机】，输入相同的 **4 位房间号** 即可直接联机，朋友无需安装任何额外软件。

## 部署步骤（约 3 分钟，0 成本）
1. 注册免费 Cloudflare 账号（https://dash.cloudflare.com）。
2. 在本目录（`relay/cloudflare/`）运行：
   ```bash
   npx wrangler login
   npx wrangler deploy
   ```
3. 终端会输出类似 `https://ratball-coop-relay.<你的子域>.workers.dev` 的地址。
4. 把 **`wss://ratball-coop-relay.<你的子域>.workers.dev`** 写入游戏根目录 `.local/relay.txt`（该文件不提交到 Git），或启动参数加上 `-- --relay=wss://...`。

## 免费额度参考
- Workers / Durable Objects 免费版：每天 100,000 次请求（WebSocket 入站按 20 条折算 1 次，相当于 **200 万条/天**）。
- 本项目默认 **15 Hz** 同步位置，双人每小时约 10.8 万条消息，免费额度足够日常十几人小规模测试游玩。
