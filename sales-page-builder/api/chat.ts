import { SignJWT } from 'jose';

export default async function handler(req: any, res: any) {
  // CORS support for local development if needed, though Vercel handles it usually
  res.setHeader('Access-Control-Allow-Credentials', true);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.ZHIPU_API_KEY;
  
  if (!apiKey) {
    return res.status(500).json({ error: 'Server configuration error: Missing API Key' });
  }

  try {
    const [id, secret] = apiKey.split('.');
    
    if (!id || !secret) {
      throw new Error('Invalid API Key format');
    }

    const encoder = new TextEncoder();
    const secretKey = encoder.encode(secret);

    const payload = {
      api_key: id,
      exp: Date.now() + 3600 * 1000, // 1 hour expiration
      timestamp: Date.now(),
    };

    const token = await new SignJWT(payload)
      .setProtectedHeader({ alg: 'HS256', sign_type: 'SIGN' })
      .sign(secretKey);

    const zhipuRes = await fetch('https://open.bigmodel.cn/api/paas/v4/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify(req.body),
    });

    const data = await zhipuRes.json();
    return res.status(zhipuRes.status).json(data);

  } catch (error: any) {
    console.error('API Error:', error);
    return res.status(500).json({ error: error.message });
  }
}
