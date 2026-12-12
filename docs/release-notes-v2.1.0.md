# swcc-node-selector v2.1.0

> First tagged release of the selector server: deterministic node naming, hardened parsing, and safe response paths.

## What's in this line

- Probe-driven node selection with sing-box / subscription exports, admin endpoints, and scheduled refresh via a Cloudflare Worker trigger.
- Domestic DoH kept out of the foreign-name resolver pool; Gemini Android backend routed through the normal node group.

## Fixes in this release

- Node names no longer drift between probe rounds (ordering is now deterministic, not completion-order).
- Stale sing-box snapshots are no longer published as fresh.
- The 62-character name-dedup loop can no longer spin forever, including when 3-digit suffixes push past the cap.
- Nodes missing credentials and unsupported protocols are rejected instead of passed through.
- Invalid domains in ad lists no longer produce invalid rules.
- A corrupt JSON line no longer aborts the whole probe batch; `/admin/nodes` no longer hangs on bad rows.
- `/singbox` no longer returns an empty 200; responses are never written twice after headers are sent.
- Ledger parsing validates shape before use.

## Verification

- Tests: `npm test` 33 pass, 0 fail (each fix verified red-first in isolation; the dedup deadlock reproduced under a subprocess hard timeout). About 800 payload-parsing fuzz cases added as regression locks.

---

# swcc-node-selector v2.1.0

> 选点服务端首个正式版本:确定性节点命名、加固解析与安全响应路径。

## 本线能力

- 探测驱动的节点选择,导出 sing-box / 订阅,管理端点,Cloudflare Worker 定时触发刷新。
- 国内 DoH 不进外文解析池;Gemini Android 后端接入普通节点分流。

## 本版修复

- 节点名不再随探测完成序每轮漂移(改为确定性排序)。
- 过期 sing-box 快照不再标为新鲜发布。
- 62 字符封顶去重不再死循环,含百位编号突破封顶的场景。
- 缺凭据节点与不支持协议被拒绝,不再放行。
- 广告名单非法域名不再产出非法规则。
- 单行坏 JSON 不再炸整批探测;`/admin/nodes` 遇坏行不再挂死。
- `/singbox` 不再空 200;headers 已发送后不再二次写响应。
- 台账解析先做形状校验。

## 验证

- 测试:`npm test` 33 通过 0 失败(每项修复隔离红绿验证;去重死循环用子进程硬超时复现)。新增约 800 载荷解析模糊回归锁。