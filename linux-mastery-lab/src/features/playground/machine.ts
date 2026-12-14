// The free practice machine behind /playground. Like a lab data file it imports engine types only;
// the engine worker imports this module when the page asks for a playground session.
//
// What is on it: the user `learner` (in the adm and sudo groups) with a home directory of practice
// files (notes, a log worth grepping, a script without execute permission, a small project), nginx
// running and enabled, a custom service that is installed but stopped, a background process to find
// and stop, and the base image's packages for apt and dpkg queries.
import type { MachineDefinition } from '@/engine/runtime'

export const PLAYGROUND_HOST = 'playground'
export const PLAYGROUND_USER = 'learner'
const H = `/home/${PLAYGROUND_USER}`

export const REPORT_TXT = `Quarterly report
================
Uptime: 99.95%
Incidents: 2
Deploys: 41
Next review: in two weeks
`

const NOTES = `Linux practice notes
====================
pwd      print the directory you are in
ls -l    list files with permissions, owner, size and date
cd ..    go up one level (cd on its own goes home)
cat      print a file; less pages through a long one
grep     print the lines that match a pattern
chmod    change permissions; chown changes the owner

TODO: learn find, sort, uniq and pipes
TODO: make deploy.sh executable
`

// 20 lines: 5 ERROR, 4 WARN, 11 INFO. Three lines mention "timeout".
export const APP_LOG = `2026-12-14T07:58:02Z INFO  api: started, listening on port 8080
2026-12-14T08:00:11Z INFO  api: GET /items 200 41ms user=ana
2026-12-14T08:01:47Z WARN  api: slow query items_by_category 1290ms
2026-12-14T08:02:02Z ERROR api: database timeout after 5000ms
2026-12-14T08:02:03Z INFO  api: retrying request in 2s
2026-12-14T08:02:05Z INFO  api: GET /items 200 38ms user=ben
2026-12-14T08:05:19Z ERROR api: database timeout after 5000ms
2026-12-14T08:09:30Z INFO  api: POST /items 201 52ms user=ana
2026-12-14T08:13:55Z WARN  api: cache miss ratio 0.42
2026-12-14T08:17:21Z ERROR api: POST /checkout 500 internal error user=chen
2026-12-14T08:20:00Z INFO  api: health check ok
2026-12-14T08:24:12Z INFO  api: GET /items/42 200 12ms user=ben
2026-12-14T08:31:40Z ERROR worker: job 1182 failed: disk quota exceeded
2026-12-14T08:33:05Z INFO  worker: job 1183 done
2026-12-14T08:36:44Z WARN  worker: queue length 120 above 100
2026-12-14T08:41:16Z ERROR api: upstream payments timeout after 3000ms
2026-12-14T08:44:59Z INFO  api: GET /items 200 40ms user=dev
2026-12-14T08:49:02Z WARN  api: certificate expires in 14 days
2026-12-14T08:52:10Z INFO  api: DELETE /items/7 204 9ms user=ana
2026-12-14T09:00:00Z INFO  api: hourly stats requests=1824
`

const ACCESS = [
  ['203.0.113.24', 'GET /items', 200],
  ['10.0.4.17', 'GET /items', 200],
  ['10.0.4.17', 'POST /items', 201],
  ['198.51.100.7', 'GET /health', 200],
  ['10.0.4.17', 'GET /items/42', 200],
  ['203.0.113.24', 'POST /checkout', 500],
  ['10.0.4.17', 'GET /items', 200],
  ['192.0.2.55', 'GET /robots.txt', 404],
  ['198.51.100.7', 'GET /health', 200],
  ['10.0.4.17', 'DELETE /items/7', 204],
  ['203.0.113.24', 'GET /items', 200],
  ['10.0.4.17', 'GET /items', 200],
] as const

export const ACCESS_LOG =
  ACCESS.map(
    ([ip, req, status], i) =>
      `${ip} - - [14/Dec/2026:08:${String(i * 4).padStart(2, '0')}:1${i % 10} +0000] "${req} HTTP/1.1" ${status} ${200 + i * 37}`,
  ).join('\n') + '\n'

export const DEPLOY_SH = `#!/bin/bash
# Deploy the practice project (it only prints messages)
echo "Deploying $HOME/project ..."
echo "Done."
`

const README = `# Inventory

A small practice project for the playground.

- data/items.csv   the stock list (name, category, quantity)
- src/report.sh    prints the item names
- config.ini       settings read by the (imaginary) app
`

export const ITEMS_CSV = `name,category,qty
keyboard,hardware,12
mouse,hardware,30
monitor,hardware,5
laptop-stand,furniture,8
desk-lamp,furniture,14
usb-cable,hardware,40
notebook,stationery,60
pen,stationery,120
`

const REPORT_SH = `#!/bin/bash
# Print the names of the items in stock
echo "Items in stock:"
tail -n +2 data/items.csv | cut -d, -f1
`

const CONFIG_INI = `[app]
name = inventory
port = 8080
log_level = info

[database]
host = localhost
timeout_ms = 5000
`

const INVENTORY_UNIT = `[Unit]
Description=Inventory practice API
After=network.target

[Service]
ExecStart=/usr/local/bin/inventory-api --port 8080
Restart=on-failure

[Install]
WantedBy=multi-user.target
`

/** Printed after the standard login banner. Bright black (90) keeps AA contrast on the terminal. */
export const PLAYGROUND_BANNER =
  '\x1b[90mPlayground: your own practice machine. Your home directory holds notes.txt, deploy.sh,\n' +
  'logs/ and project/. Try `ls -l`, `cat notes.txt` or `grep ERROR logs/app.log`.\n' +
  'Break anything you like: Reset puts the machine back.\x1b[0m\n\n'

export const playgroundMachine: MachineDefinition = {
  setup(b) {
    b.hostname(PLAYGROUND_HOST)
    b.user(PLAYGROUND_USER, { groups: ['adm', 'sudo'], comment: 'Learner' })
    const own = { owner: PLAYGROUND_USER }

    b.file(`${H}/notes.txt`, NOTES, { ...own, mode: 0o644, minutesAgo: 60 * 26 })
    b.file(`${H}/deploy.sh`, DEPLOY_SH, { ...own, mode: 0o644, minutesAgo: 60 * 3 })
    b.dir(`${H}/logs`, { ...own, mode: 0o755 })
    b.file(`${H}/logs/app.log`, APP_LOG, { ...own, mode: 0o644, minutesAgo: 1 })
    b.file(`${H}/logs/access.log`, ACCESS_LOG, { ...own, mode: 0o644, minutesAgo: 2 })
    // Copies at the top of the home directory, because many command-page examples use these names
    // in the current directory (grep -in error app.log, less app.log, awk on access.log, cat report.txt).
    b.file(`${H}/app.log`, APP_LOG, { ...own, mode: 0o644, minutesAgo: 1 })
    b.file(`${H}/access.log`, ACCESS_LOG, { ...own, mode: 0o644, minutesAgo: 2 })
    b.file(`${H}/report.txt`, REPORT_TXT, { ...own, mode: 0o644, minutesAgo: 60 * 2 })

    b.dir(`${H}/project`, { ...own, mode: 0o755 })
    b.file(`${H}/project/README.md`, README, { ...own, mode: 0o644, minutesAgo: 60 * 24 * 3 })
    b.file(`${H}/project/config.ini`, CONFIG_INI, { ...own, mode: 0o644, minutesAgo: 60 * 24 * 3 })
    b.file(`${H}/project/.gitignore`, '*.log\ntmp/\n', { ...own, mode: 0o644, minutesAgo: 60 * 24 * 3 })
    b.dir(`${H}/project/data`, { ...own, mode: 0o755 })
    b.file(`${H}/project/data/items.csv`, ITEMS_CSV, { ...own, mode: 0o644, minutesAgo: 60 * 5 })
    b.dir(`${H}/project/src`, { ...own, mode: 0o755 })
    b.file(`${H}/project/src/report.sh`, REPORT_SH, { ...own, mode: 0o755, minutesAgo: 60 * 24 })

    // services: nginx running and enabled; a custom unit installed but stopped and disabled
    b.install('nginx')
    b.unitState('nginx', { enabled: true, state: 'active' })
    b.unit('inventory.service', {
      file: INVENTORY_UNIT,
      path: '/etc/systemd/system/inventory.service',
      binary: '/usr/local/bin/inventory-api',
      enabled: false,
      state: 'inactive',
    })

    // a forgotten background job to find with ps and stop with kill
    b.process({
      command: 'python3',
      args: ['python3', '-m', 'http.server', '8000'],
      user: PLAYGROUND_USER,
      cpu: 0.3,
      mem: 0.6,
      vszKiB: 31240,
      rssKiB: 19876,
      startedMinutesAgo: 95,
      cpuSeconds: 4,
    })

    b.env('EDITOR', 'nano')
    b.login(PLAYGROUND_USER)
  },
  checks: [],
}
