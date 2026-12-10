// 练习四：智能报修小助手 —— AI 排查建议接口（Vercel Serverless 函数）
// 根据报修单的设备与故障描述，生成三条通俗、安全的建议并回写保存。
const { createClient } = require('@supabase/supabase-js');

// 多模型配置表：OpenAI 兼容网关，一套调用代码适配四家。
const modelConfigMap = {
  doubao: {
    baseURL: 'https://ark.cn-beijing.volces.com/api/v1',
    apiKeyEnv: 'DOUBAO_API_KEY',
    model: 'doubao-pro-32k',
    label: '豆包（火山方舟）',
  },
  deepseek: {
    baseURL: 'https://api.deepseek.com/v1',
    apiKeyEnv: 'DEEPSEEK_API_KEY',
    model: 'deepseek-chat',
    label: 'DeepSeek',
  },
  qwen: {
    baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    apiKeyEnv: 'QWEN_API_KEY',
    model: 'qwen-plus',
    label: '通义千问',
  },
  kimi: {
    baseURL: 'https://api.moonshot.cn/v1',
    apiKeyEnv: 'KIMI_API_KEY',
    model: 'moonshot-v1-8k',
    label: 'Kimi',
  },
};

function getSupabase() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !/^https?:\/\//i.test(url)) return null;
  return createClient(url, key);
}

function json(res, status, payload) {
  res.status(status).setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: '仅支持 POST 请求' });

  let body = {};
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  } catch (e) {
    return json(res, 400, { error: '请求体不是合法 JSON' });
  }

  const id = body.id;
  const device = String(body.device || '').trim();
  const description = String(body.description || '').trim();
  if (!id || !device || !description) return json(res, 400, { error: '缺少报修信息' });

  const modelKey = String(body.model || 'doubao').trim();
  const config = modelConfigMap[modelKey] || modelConfigMap.doubao;
  const apiKey = process.env[config.apiKeyEnv];
  if (!apiKey) {
    return json(res, 503, { error: `尚未配置 ${config.label} 的密钥（环境变量 ${config.apiKeyEnv}）` });
  }

  const systemPrompt =
    '你是办公设备报修排查助手。根据设备和故障描述，给出 3 条通俗、安全、普通人可自行检查的建议；' +
    '不要指导带电拆机等危险操作，需要专业维修时提示联系维修人员。每条建议单独一行，不要多余开场白。';
  const userPrompt = `设备：${device}\n故障描述：${description}`;

  let upstream;
  try {
    upstream = await fetch(config.baseURL.replace(/\/$/, '') + '/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        stream: false,
      }),
    });
  } catch (err) {
    return json(res, 502, { error: '调用 AI 失败：' + err.message });
  }

  if (!upstream.ok || !upstream.body) {
    const errText = await upstream.text().catch(() => '');
    return json(res, upstream.status || 502, { error: 'AI 返回错误：' + errText.slice(0, 300) });
  }

  const out = await upstream.json();
  const text = (out && out.choices && out.choices[0] && out.choices[0].message && out.choices[0].message.content) || '';

  // 按行拆分，去掉编号前缀，取最多三条
  const suggestions = text
    .split(/\n+/)
    .map((s) => s.replace(/^\s*[0-9]+[.、)]\s*/, '').trim())
    .filter(Boolean)
    .slice(0, 3);

  if (!suggestions.length) return json(res, 502, { error: 'AI 未返回有效建议' });

  // 建议回写到报修单，刷新后仍可见
  try {
    const sb = getSupabase();
    if (sb) {
      await sb.from('repairs').update({ ai_suggestions: JSON.stringify(suggestions) }).eq('id', id);
    }
  } catch (e) {
    console.error('保存建议失败：', e.message);
  }

  return json(res, 200, { suggestions });
};
