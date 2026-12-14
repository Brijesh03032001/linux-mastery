import type { LabMeta } from '../types'
import type { LabDefinition } from '../lab-types'

export const meta: LabMeta = {
  id: 'log-triage',
  title: 'Log triage with text tools',
  lesson: 'files-permissions-storage/files-and-text-tools',
  kind: 'starter',
  difficulty: 'intro',
  minutes: 15,
  objective: 'Answer three questions about last night’s logs with grep, cut, sort, uniq and redirection.',
  order: 2,
}

const H = '/home/learner'

// app.log: 7 lines with level ERROR, and 3 more lines that mention "error" in lower case
const APP_LOG = `2026-12-14T01:58:02Z INFO  api: started worker pool size=8
2026-12-14T02:00:11Z INFO  api: GET /api/orders 200 41ms
2026-12-14T02:03:47Z WARN  api: slow query orders_by_user 1290ms
2026-12-14T02:04:02Z ERROR api: upstream payments timeout after 5000ms
2026-12-14T02:04:03Z INFO  api: retry scheduled after error budget check
2026-12-14T02:05:19Z ERROR api: upstream payments timeout after 5000ms
2026-12-14T02:06:44Z INFO  api: GET /api/orders 200 38ms
2026-12-14T02:09:30Z ERROR db: connection reset by peer
2026-12-14T02:10:02Z INFO  api: error rate back under threshold
2026-12-14T02:13:55Z WARN  api: cache miss ratio 0.42
2026-12-14T02:17:21Z ERROR api: POST /api/checkout 500 internal error
2026-12-14T02:20:00Z INFO  api: health check ok
2026-12-14T02:31:40Z ERROR worker: job 88812 failed: disk quota exceeded
2026-12-14T02:33:05Z INFO  worker: job 88813 done
2026-12-14T02:41:16Z ERROR api: upstream payments timeout after 5000ms
2026-12-14T02:44:59Z INFO  api: alert cleared, see error dashboard
2026-12-14T02:52:10Z ERROR db: deadlock detected on table orders
2026-12-14T03:00:00Z INFO  api: hourly stats requests=18211
`

const DB_LOG = `2026-12-14 02:09:29 UTC [2211] LOG:  could not receive data from client: Connection reset by peer
2026-12-14 02:21:14 UTC [2240] LOG:  statement timeout on query 0x7fa1 (5000 ms)
2026-12-14 02:52:10 UTC [2302] ERROR:  deadlock detected
`

const WORKER_LOG = `02:31:39 job 88812 start
02:31:40 job 88812 quota exceeded
02:33:05 job 88813 done
`

const IPS: [string, number][] = [
  ['203.0.113.24', 4],
  ['10.0.4.17', 9],
  ['198.51.100.7', 6],
  ['10.0.4.20', 3],
  ['192.0.2.55', 2],
]

function accessLog(): string {
  const lines: string[] = []
  const paths = ['/api/orders', '/api/checkout', '/health', '/api/cart', '/static/app.js']
  let minute = 0
  let i = 0
  const pending = IPS.map(([ip, n]) => ({ ip, n }))
  while (pending.some((p) => p.n > 0)) {
    for (const p of pending) {
      if (p.n <= 0) continue
      p.n--
      const mm = String(minute % 60).padStart(2, '0')
      lines.push(
        `${p.ip} - - [14/Dec/2026:02:${mm}:${String((i * 7) % 60).padStart(2, '0')} +0000] "GET ${paths[i % paths.length]} HTTP/1.1" ${i % 9 === 4 ? 500 : 200} ${300 + ((i * 37) % 900)}`,
      )
      minute += 2
      i++
    }
  }
  return lines.join('\n') + '\n'
}

const IP_RE = /\b\d{1,3}(?:\.\d{1,3}){3}\b/g

export const lab: LabDefinition = {
  story:
    'The web application on **web1** had a bad night. Its logs are in `/var/log/app/`. Before the morning stand-up your lead wants three facts, each saved in a small file under `~/triage` so they can be pasted into the incident notes.\n\nThis is what `grep`, `cut`, `sort`, `uniq` and redirection are for: small tools joined by pipes.',
  tasks: [
    '`~/triage/error-count.txt`: the number of lines in `app.log` whose level is `ERROR` (just the number).',
    '`~/triage/top-ip.txt`: the client IP address that made the most requests in `access.log`.',
    '`~/triage/timeout-files.txt`: the names of the files in `/var/log/app` that mention `timeout`, one per line.',
  ],
  setup(b) {
    b.hostname('web1')
    b.user('learner', { groups: ['adm', 'sudo'] })
    b.dir('/var/log/app', { mode: 0o755 })
    b.file('/var/log/app/app.log', APP_LOG, { mode: 0o644, minutesAgo: 380 })
    b.file('/var/log/app/access.log', accessLog(), { mode: 0o644, minutesAgo: 375 })
    b.file('/var/log/app/db.log', DB_LOG, { mode: 0o644, minutesAgo: 370 })
    b.file('/var/log/app/worker.log', WORKER_LOG, { mode: 0o644, minutesAgo: 400 })
    b.login('learner')
  },
  hints: [
    'Look before you count: `head /var/log/app/app.log` and `head /var/log/app/access.log`. `grep` is case sensitive by default, which matters here. Make `~/triage` first.',
    '`grep -c PATTERN FILE` counts matching lines. In `access.log` the IP is the first space-separated field: `cut -d" " -f1` extracts it, `sort | uniq -c | sort -rn` counts and ranks. `grep -l` prints file names instead of lines. Send output to a file with `>`.',
    '`mkdir ~/triage`, then `grep -c ERROR /var/log/app/app.log > ~/triage/error-count.txt`, `cut -d" " -f1 /var/log/app/access.log | sort | uniq -c | sort -rn | head -1 > ~/triage/top-ip.txt`, and `grep -l timeout /var/log/app/* > ~/triage/timeout-files.txt`.',
  ],
  checks: [
    {
      id: 'errors',
      label: 'error-count.txt holds the number of ERROR lines in app.log',
      test: (p) => (p.read(`${H}/triage/error-count.txt`) ?? '').trim().split(/\s+/)[0] === '7',
    },
    {
      id: 'topip',
      label: 'top-ip.txt names the busiest client and no other address',
      test: (p) => {
        const ips = (p.read(`${H}/triage/top-ip.txt`) ?? '').match(IP_RE) ?? []
        return ips.length > 0 && ips.every((ip) => ip === '10.0.4.17')
      },
    },
    {
      id: 'timeouts',
      label: 'timeout-files.txt lists exactly the files that mention timeout',
      test: (p) => {
        const text = p.read(`${H}/triage/timeout-files.txt`)
        if (text === null) return false
        const lines = text
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean)
        if (lines.some((l) => l.includes(':') || l.includes(' '))) return false
        const names = new Set(lines.map((l) => l.split('/').pop()))
        return lines.length === 2 && names.has('app.log') && names.has('db.log')
      },
    },
    {
      id: 'logs',
      label: 'The original logs are unchanged',
      test: (p) => p.read('/var/log/app/app.log') === APP_LOG && p.read('/var/log/app/db.log') === DB_LOG,
    },
  ],
  solution: [
    { command: 'mkdir ~/triage', why: 'A place for the three answers.' },
    { command: 'head -5 /var/log/app/app.log', why: 'Learn the format first: timestamp, level, message.' },
    {
      command: 'grep -c ERROR /var/log/app/app.log',
      why: '`-c` counts matching lines. Matching is case sensitive, so lines that merely say “error” in the message are not counted.',
    },
    {
      command: 'grep -c ERROR /var/log/app/app.log > ~/triage/error-count.txt',
      why: '`>` sends standard output to a file, replacing its contents.',
    },
    {
      command: 'cut -d" " -f1 /var/log/app/access.log | sort | uniq -c | sort -rn | head -3',
      why: 'Take the first field, group identical lines (`uniq` only merges neighbours, hence the first `sort`), count them, rank numerically in reverse.',
    },
    {
      command:
        'cut -d" " -f1 /var/log/app/access.log | sort | uniq -c | sort -rn | head -1 > ~/triage/top-ip.txt',
      why: 'Keep only the busiest client.',
    },
    {
      command: 'grep -l timeout /var/log/app/*',
      why: '`-l` prints the names of files that contain a match, not the matching lines.',
    },
    { command: 'grep -l timeout /var/log/app/* > ~/triage/timeout-files.txt', why: 'The third answer.' },
    { command: 'cat ~/triage/*', why: 'Read back what you saved.' },
  ],
  learned:
    '`grep` searches contents and returns matching lines by default; `-c` counts them, `-l` lists file names, and matching is case sensitive unless you add `-i`. `cut`, `sort`, `uniq -c` and `sort -rn` turn a log into a ranking, because `uniq` only merges adjacent duplicates. `>` overwrites, `>>` appends, and only standard output goes through a pipe.',
  wrongAttempts: [
    {
      label: 'counts case-insensitively and catches lines that only mention “error”',
      commands: [
        'mkdir ~/triage',
        'grep -ic error /var/log/app/app.log > ~/triage/error-count.txt',
        'cut -d" " -f1 /var/log/app/access.log | sort | uniq -c | sort -rn | head -1 > ~/triage/top-ip.txt',
        'grep -l timeout /var/log/app/* > ~/triage/timeout-files.txt',
      ],
    },
    {
      label: 'saves matching lines instead of file names',
      commands: [
        'mkdir ~/triage',
        'grep -c ERROR /var/log/app/app.log > ~/triage/error-count.txt',
        'cut -d" " -f1 /var/log/app/access.log | sort | uniq -c | sort -rn | head -1 > ~/triage/top-ip.txt',
        'grep -r timeout /var/log/app > ~/triage/timeout-files.txt',
      ],
    },
    {
      label: 'takes the first request instead of the busiest client',
      commands: [
        'mkdir ~/triage',
        'grep -c ERROR /var/log/app/app.log > ~/triage/error-count.txt',
        'head -1 /var/log/app/access.log > ~/triage/top-ip.txt',
        'grep -l timeout /var/log/app/* > ~/triage/timeout-files.txt',
      ],
    },
  ],
  files: ['/var/log/app/app.log', '/var/log/app/access.log'],
}
