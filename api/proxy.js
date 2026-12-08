/**
 * ==================================================================
 *  ZettBOT Microsite v3.0 Hybrid — Vercel Serverless Proxy
 *  Lokasi file di GitHub: api/proxy.js
 * ==================================================================
 */

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const gasUrl = (process.env.GAS_WEBAPP_URL || '').trim();
  const apiSecret = (process.env.API_SECRET || '').trim();

  if (!gasUrl) {
    return res.status(200).json({
      success: false,
      error: 'GAS_WEBAPP_URL belum diatur di Vercel (Settings > Environment Variables), atau belum di-Redeploy.'
    });
  }

  try {
    let response;

    if (req.method === 'GET') {
      const targetUrl = apiSecret
        ? gasUrl + (gasUrl.indexOf('?') > -1 ? '&' : '?') + 'secret=' + encodeURIComponent(apiSecret)
        : gasUrl;

      response = await fetch(targetUrl, {
        method: 'GET',
        redirect: 'follow'
      });
    } else if (req.method === 'POST') {
      let payload = req.body;
      if (typeof payload === 'string') {
        try {
          payload = JSON.parse(payload);
        } catch (e) {
          payload = {};
        }
      }
      payload = (payload && typeof payload === 'object') ? Object.assign({}, payload) : {};

      if (apiSecret) {
        payload.secret = apiSecret;
      }

      response = await fetch(gasUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
        redirect: 'follow'
      });
    } else {
      return res.status(200).json({
        success: false,
        error: 'Metode HTTP tidak diizinkan.'
      });
    }

    const text = await response.text();

    try {
      const json = JSON.parse(text);
      if (req.method === 'GET' && json && json.success !== false) {
        res.setHeader('Cache-Control', 's-maxage=30, stale-while-revalidate=60');
      }
      return res.status(200).json(json);
    } catch (jsonErr) {
      return res.status(200).json({
        success: false,
        error: 'URL Apps Script tidak mengembalikan JSON. Pastikan Deploy Web App diatur ke "Anyone" dan sudah dibuat New Version.'
      });
    }
  } catch (err) {
    return res.status(200).json({
      success: false,
      error: 'Gagal menghubungi Google Apps Script: ' + (err && err.message ? err.message : String(err))
    });
  }
};
