import { handleAgoraToken } from '../../../server/agora-token-handler.js';

export default async function handler(req, res) {
  return handleAgoraToken(req, res);
}
