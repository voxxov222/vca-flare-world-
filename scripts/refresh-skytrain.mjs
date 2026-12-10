import { readFile, writeFile } from 'node:fs/promises';

const file = new URL('../src/world/projects.json', import.meta.url);
const cached = JSON.parse(await readFile(file, 'utf8'));
try {
  const response = await fetch('https://flare.builders/sitemap', { signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw Error('Directory returned ' + response.status);
  const html = await response.text();
  const decode = value => value.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').trim();
  const projects = new Map();
  let category = 'Ecosystem';
  for (const match of html.matchAll(/<h3\b[^>]*>([\s\S]*?)<\/h3>|<a\b[^>]*href=["'](?:https:\/\/flare\.builders)?(\/listings\/[^"'?#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    if (match[1]) { category = decode(match[1]); continue; }
    const name = decode(match[3]);
    if (name) projects.set(match[2], {name, category, url: 'https://flare.builders' + match[2]});
  }
  if (projects.size < cached.length * 0.9) throw Error('Incomplete sitemap');
  await writeFile(file, JSON.stringify([...projects.values()], null, 2));
  console.log('SkyTrain directory refreshed:', projects.size);
} catch (error) {
  console.warn('Using bundled SkyTrain directory:', cached.length, error.message);
}
