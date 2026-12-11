// El horario de GitHub Actions se salta casi todas las ejecuciones; este Worker
// lanza el mismo workflow con puntualidad, sin depender de ningún PC encendido.
const DISPATCH_URL =
  'https://api.github.com/repos/javieragradanokrasimirova-ai/poe2-squad/actions/workflows/update-and-deploy.yml/dispatches';

export default {
  async scheduled(_event, env) {
    const res = await fetch(DISPATCH_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.GH_TOKEN}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'poe2-squad-cron',
      },
      body: JSON.stringify({ ref: 'main' }),
    });
    if (!res.ok) throw new Error(`GitHub respondió ${res.status}: ${await res.text()}`);
  },
};
