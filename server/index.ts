import { createServer } from 'node:http'
import sirv from 'sirv'
import { rankingsApi } from './feed.ts'

const files = sirv('dist')
const port = Number(process.env.PORT || 3000)
createServer((req, res) => {
  if (req.url?.split('?')[0] === '/api/rankings') return rankingsApi(req, res)
  files(req, res)
}).listen(port, '0.0.0.0', () => console.log('RankAI listening on port ' + port))
