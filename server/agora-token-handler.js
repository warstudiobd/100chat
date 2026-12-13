import { createClient } from '@supabase/supabase-js';
import agora from 'agora-token';

const { RtcRole, RtcTokenBuilder } = agora;
const roomIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const tokenLifetimeSeconds = 15 * 60;

export async function handleAgoraToken(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method === 'OPTIONS') {
    res.setHeader('Allow', 'POST, OPTIONS');
    res.statusCode = 204;
    return res.end();
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return send(res, 405, { error: 'Method not allowed.' });
  }

  const appId = process.env.AGORA_APP_ID?.trim();
  const appCertificate = process.env.AGORA_APP_CERTIFICATE?.trim();
  const supabaseUrl = process.env.SUPABASE_URL?.trim();
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY?.trim();
  if (!appId || !appCertificate || !supabaseUrl || !supabaseAnonKey) {
    return send(res, 503, { error: 'Voice service is not configured.' });
  }
  if (!/^[0-9a-f]{32}$/i.test(appId)) {
    return send(res, 503, { error: 'Voice service is not configured.' });
  }

  const accessToken = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!accessToken || accessToken.length > 8192) {
    return send(res, 401, { error: 'A valid signed-in session is required.' });
  }

  let roomId;
  try {
    roomId = typeof req.body?.roomId === 'string' ? req.body.roomId.trim() : '';
  } catch {
    roomId = '';
  }
  if (!roomIdPattern.test(roomId)) {
    return send(res, 400, { error: 'A valid roomId is required.' });
  }

  try {
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
    });
    const { data: userResult, error: authError } = await supabase.auth.getUser(accessToken);
    const user = userResult?.user;
    if (authError || !user) return send(res, 401, { error: 'A valid signed-in session is required.' });

    const { data: membership, error: membershipError } = await supabase
      .from('room_members')
      .select('role')
      .eq('room_id', roomId)
      .eq('user_id', user.id)
      .is('left_at', null)
      .maybeSingle();
    if (membershipError) return send(res, 503, { error: 'Unable to verify room membership.' });
    if (!membership) return send(res, 403, { error: 'Join the room before requesting audio access.' });

    const channel = `room-${roomId.replaceAll('-', '')}`;
    const mayPublish = ['host', 'cohost', 'speaker'].includes(membership.role);
    const role = mayPublish ? RtcRole.PUBLISHER : RtcRole.SUBSCRIBER;
    const rtcToken = RtcTokenBuilder.buildTokenWithUserAccount(
      appId,
      appCertificate,
      channel,
      user.id,
      role,
      tokenLifetimeSeconds,
      tokenLifetimeSeconds,
    );
    return send(res, 200, {
      appId,
      channel,
      token: rtcToken,
      account: user.id,
      role: mayPublish ? 'publisher' : 'audience',
      expiresIn: tokenLifetimeSeconds,
      expiresAt: new Date(Date.now() + tokenLifetimeSeconds * 1000).toISOString(),
    });
  } catch {
    return send(res, 500, { error: 'Unable to issue voice access.' });
  }
}

function send(res, statusCode, body) {
  res.statusCode = statusCode;
  return res.end(JSON.stringify(body));
}
