// 练习四：智能报修小助手 —— 报修单接口（Vercel Serverless 函数）
// GET 列表（支持 status 筛选）/ POST 新建 / PATCH 更新状态或 AI 建议
const { createClient } = require('@supabase/supabase-js');

const VALID_STATUS = ['pending', 'processing', 'done'];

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
  const sb = getSupabase();
  if (!sb) return json(res, 503, { error: '尚未配置 Supabase 环境变量' });

  // GET /api/repairs?status=pending|processing|done
  if (req.method === 'GET') {
    const reqUrl = new URL(req.url, 'http://localhost');
    const status = reqUrl.searchParams.get('status');
    let q = sb
      .from('repairs')
      .select('id,name,area,device,description,status,ai_suggestions,created_at')
      .order('created_at', { ascending: false });
    if (status && VALID_STATUS.includes(status)) q = q.eq('status', status);

    const { data, error } = await q;
    if (error) return json(res, 500, { error: error.message });
    return json(res, 200, data || []);
  }

  // POST /api/repairs 新建报修单
  if (req.method === 'POST') {
    let body = {};
    try {
      body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    } catch (e) {
      return json(res, 400, { error: '请求体不是合法 JSON' });
    }

    const name = String(body.name || '').trim();
    const area = String(body.area || '').trim();
    const device = String(body.device || '').trim();
    const description = String(body.description || '').trim();

    if (!name || !area || !device || !description) {
      return json(res, 400, { error: '请完整填写姓名、办公区、设备和故障描述' });
    }

    const { data, error } = await sb
      .from('repairs')
      .insert({ name, area, device, description, status: 'pending' })
      .select()
      .single();
    if (error) return json(res, 500, { error: error.message });
    return json(res, 201, data);
  }

  // PATCH /api/repairs 更新状态或保存 AI 建议
  if (req.method === 'PATCH') {
    let body = {};
    try {
      body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    } catch (e) {
      return json(res, 400, { error: '请求体不是合法 JSON' });
    }

    const id = body.id;
    if (!id) return json(res, 400, { error: '缺少报修单 id' });

    const patch = {};
    if (body.status !== undefined) {
      if (!VALID_STATUS.includes(body.status)) return json(res, 400, { error: '状态值不合法' });
      patch.status = body.status;
    }
    if (body.ai_suggestions !== undefined) patch.ai_suggestions = body.ai_suggestions;

    if (!Object.keys(patch).length) return json(res, 400, { error: '没有可更新的内容' });

    const { data, error } = await sb
      .from('repairs')
      .update(patch)
      .eq('id', id)
      .select()
      .single();
    if (error) return json(res, 500, { error: error.message });
    return json(res, 200, data);
  }

  return json(res, 405, { error: '仅支持 GET / POST / PATCH 请求' });
};
