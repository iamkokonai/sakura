// Поиск треков Spotify. Ключи лежат в переменных окружения Vercel, в браузер они не попадают.
const ORIGINS = ['https://sakura.kokonaihub.com', 'http://sakura.kokonaihub.com', 'https://happynewyear.kokonaihub.com', 'http://happynewyear.kokonaihub.com'];
const XMAS = /christmas|xmas|santa|jingle|sleigh|snow|winter|no[eë]l|holiday|mistletoe|rudolph|feliz navidad|silent night|рождеств|новый год|новогод/i;
let token = null, until = 0;

async function getToken() {
  if (token && Date.now() < until) return token;
  const { SPOTIFY_CLIENT_ID: id, SPOTIFY_CLIENT_SECRET: secret } = process.env;
  if (!id || !secret) throw new Error('Spotify keys are not set');
  const r = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(id + ':' + secret).toString('base64'),
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: 'grant_type=client_credentials'
  });
  if (!r.ok) throw new Error('token ' + r.status);
  const data = await r.json();
  token = data.access_token;
  until = Date.now() + (data.expires_in - 60) * 1000;
  return token;
}

module.exports = async (req, res) => {
  const origin = req.headers.origin;
  res.setHeader('Vary', 'Origin');
  if (ORIGINS.includes(origin)) res.setHeader('Access-Control-Allow-Origin', origin);
  const q = String(req.query.q || '').trim().slice(0, 100);
  if (!q) return res.status(400).json({ error: 'empty query' });
  const xmas = req.query.xmas === '1'; // только рождественские песни
  try {
    const r = await fetch('https://api.spotify.com/v1/search?type=track&limit=' + (xmas ? 10 : 5) + '&q=' + encodeURIComponent(xmas ? q + ' christmas' : q), {
      headers: { Authorization: 'Bearer ' + await getToken() }
    });
    if (!r.ok) throw new Error('search ' + r.status);
    const data = await r.json();
    res.setHeader('Cache-Control', 's-maxage=3600');
    res.status(200).json({
      tracks: data.tracks.items.filter(t => !xmas || XMAS.test(t.name + ' ' + (t.album ? t.album.name : ''))).slice(0, 5).map(t => ({ id: t.id, name: t.name, artists: t.artists.map(a => a.name).join(', ') }))
    });
  } catch (e) {
    console.error(e.message);
    res.status(502).json({ error: 'search failed' });
  }
};
