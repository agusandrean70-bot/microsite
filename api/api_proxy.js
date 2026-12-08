/**
 * ==================================================================
 *  ZettBOT Microsite v3.0 Hybrid — Vercel Serverless Proxy
 *  Path di repositori GitHub: api/proxy.js
 * ==================================================================
 *  Fungsi:
 *  - Meneruskan request GET/POST dari frontend ke Google Apps Script
 *    tanpa kendala CORS.
 *  - Menyembunyikan URL Web App Apps Script (GAS_WEBAPP_URL) &
 *    API_SECRET (opsional) di Environment Variables Vercel.
 */

module.exports = async function handler(req, res) {
  // Header CORS aman
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const gasUrl = process.env.GAS_WEBAPP_URL;
  const apiSecret = process.env.API_SECRET || '';

  if (!gasUrl) {
    return res.status(500).json({
      success: false,
      error: 'Environment Variable GAS_WEBAPP_URL belum diatur di Vercel.'
    });
  }

  try {
    let response;

    if (req.method === 'GET') {
      // Teruskan GET untuk memuat data publik microsite
      const targetUrl = apiSecret
        ? gasUrl + (gasUrl.indexOf('?') > -1 ? '&' : '?') + 'secret=' + encodeURIComponent(apiSecret)
        : gasUrl;

      response = await fetch(targetUrl, {
        method: 'GET',
        redirect: 'follow'
      });
    } else if (req.method === 'POST') {
      // Parse body request dari frontend
      let payload = req.body;
      if (typeof payload === 'string') {
        try {
          payload = JSON.parse(payload);
        } catch (parseErr) {
          payload = {};
        }
      }
      payload = payload && typeof payload === 'object' ? Object.assign({}, payload) : {};

      // Sisipkan API_SECRET di sisi server jika dikonfigurasi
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
      return res.status(405).json({
        success: false,
        error: 'Metode HTTP tidak diizinkan.'
      });
    }

    const text = await response.text();

    // Validasi apakah balasan dari Apps Script berupa JSON yang valid
    try {
      const json = JSON.parse(text);
      if (req.method === 'GET') {
        // Cache ringan di edge CDN Vercel (30 detik) agar halaman publik makin kencang
        res.setHeader('Cache-Control', 's-maxage=30, stale-while-revalidate=60');
      }
      return res.status(200).json(json);
    } catch (jsonErr) {
      return res.status(502).json({
        success: false,
        error: 'Respons Apps Script bukan JSON valid. Pastikan Deployment diatur ke "Anyone" dan sudah dibuat New Version.'
      });
    }
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: 'Gagal menghubungi backend Apps Script: ' + (err && err.message ? err.message : String(err))
    });
  }
}
