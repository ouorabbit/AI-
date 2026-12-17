import { copyFile, mkdir } from 'node:fs/promises'

await mkdir('downloads', { recursive: true })
for (const file of ['RankAI.html', 'RankAI-offline.html']) {
  await copyFile('dist/' + file, 'downloads/' + file)
}
