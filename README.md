# 练习四：智能报修小助手

低代码开发实践课堂项目（单人演示版）。Vercel Serverless 函数 + Supabase，支持提交报修单、查看列表与详情、流转处理状态（待处理 / 处理中 / 已完成）、按状态筛选，并可一键获取 AI 排查建议，建议随报修单保存、刷新后仍可见。

## 目录结构

```
smart-repair/
├── index.html          # 前端页面：报修表单、列表、详情、状态操作、筛选、AI 建议
├── api/
│   ├── repairs.js      # GET 列表（含状态筛选）/ POST 新建 / PATCH 更新状态或建议
│   └── ai.js           # POST 生成三条 AI 排查建议并回写保存
├── sql/
│   └── init.sql        # repairs 建表 SQL + 匿名读写 RLS 策略与授权
├── .env.example        # 环境变量样例（密钥不入库）
├── package.json
└── README.md
```

## 环境变量

在 Vercel 项目 Settings → Environment Variables 中配置，密钥一律走环境变量，不写进代码、不上传 GitHub。

| 变量 | 说明 |
| --- | --- |
| `SUPABASE_URL` | Supabase 项目地址 |
| `SUPABASE_ANON_KEY` | Supabase anon public key（公开客户端密钥） |
| `DOUBAO_API_KEY` | 豆包 / 火山方舟密钥 |
| `DEEPSEEK_API_KEY` | DeepSeek 密钥 |
| `QWEN_API_KEY` | 通义千问密钥（compatible-mode 地址） |
| `KIMI_API_KEY` | Kimi 密钥 |

## 模型配置（OpenAI 兼容网关）

| 模型 | 接口地址 | 环境变量 |
| --- | --- | --- |
| 豆包（火山方舟） | https://ark.cn-beijing.volces.com/api/v1 | `DOUBAO_API_KEY` |
| DeepSeek | https://api.deepseek.com/v1 | `DEEPSEEK_API_KEY` |
| 通义千问 DashScope | https://dashscope.aliyuncs.com/compatible-mode/v1 | `QWEN_API_KEY` |
| Kimi（月之暗面） | https://api.moonshot.cn/v1 | `KIMI_API_KEY` |

## 功能说明

- **提交报修**：填写报修人、办公区、设备、故障描述，必填校验通过后入库，状态默认为「待处理」。
- **列表与筛选**：全部 / 待处理 / 处理中 / 已完成 一键切换；点击条目展开详情。
- **状态流转**：详情页下拉切换状态，保存到数据库。
- **AI 排查建议**：点击「获取排查建议」，根据设备与故障描述生成三条通俗、安全的建议；生成中按钮禁用，建议随报修单保存，刷新或再次打开仍可见。
- **权限**：本练习为单人演示，未接入登录系统；同组共享、未登录不可读写等账号相关能力留作后续扩展项。

## 部署步骤

1. 在 Supabase SQL Editor 执行 `sql/init.sql`，创建 `repairs` 表。
2. 代码推送到 GitHub main 分支。
3. Vercel 导入该仓库，在环境变量中填入上述配置。
4. 等待部署完成，访问 Vercel 分配的公网网址即可使用。

## 安全说明

- 大模型密钥只存环境变量，不提交 `.env`（已在 `.gitignore` 排除）。
- 通义千问必须使用 `compatible-mode` 兼容地址。
- 建议仅作普通人安全自查参考，不指导带电拆机等危险操作；需要专业维修时应联系维修人员。
- 部署更新：重新构建以注入 Supabase 环境变量。
