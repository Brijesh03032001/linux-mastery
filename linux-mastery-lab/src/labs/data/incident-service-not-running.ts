import type { LabMeta } from '../types'
import type { LabDefinition } from '../lab-types'

export const meta: LabMeta = {
  id: 'incident-service-not-running',
  title: 'Enabled but not running, and the one that came back',
  lesson: 'systemd-and-services/systemd-basics',
  kind: 'incident',
  difficulty: 'advanced',
  minutes: 25,
  objective:
    'Read the journal to fix an enabled-but-failed nginx, silence cups for good including its triggers, keep apache2 masked, and apply an edited unit with daemon-reload.',
  caseStudy: 'case-studies/service-enabled-but-not-running',
  order: 3,
}

function myappUnit(level: string) {
  return `[Unit]
Description=My application
After=network-online.target
Wants=network-online.target

[Service]
ExecStart=/usr/local/bin/myapp --port 9000
User=myapp
Environment=LOG_LEVEL=${level}
Restart=on-failure

[Install]
WantedBy=multi-user.target
`
}

export const lab: LabDefinition = {
  story:
    'You manage **web1**, an Ubuntu server with nginx in front of an application. Four things are wrong this morning, the same four as in the case study.\n\n- After a reboot nginx is not running, yet `systemctl is-enabled nginx` says `enabled`.\n- A colleague stopped and disabled `cups` to turn printing off, but it keeps coming back.\n- `apache2` was masked last month so it stops fighting nginx for port 80. Leave it that way.\n- Someone edited `/etc/systemd/system/myapp.service` to set `LOG_LEVEL=debug`, and the application still logs at `info`.',
  tasks: [
    'Find out why nginx failed, fix the cause, and get it running. Keep it enabled.',
    'Make cups impossible to start, including the units that trigger it, and stop them now.',
    'Keep apache2 masked.',
    'Make the running myapp pick up the edited unit file.',
  ],
  setup(b) {
    b.hostname('web1')
    b.user('learner', { groups: ['adm', 'sudo'] })
    b.user('myapp', { home: '/var/lib/myapp', shell: '/usr/sbin/nologin', comment: 'myapp service' })
    b.install('apache2')
    b.unitState('apache2', { enabled: true, state: 'inactive' })
    b.symlink('/etc/systemd/system/apache2.service', '/dev/null')
    b.install('nginx')
    b.file(
      '/etc/nginx/sites-available/default',
      '##\n# Default server configuration\n##\nserver {\n\tlistn 80 default_server;\n\tlisten [::]:80 default_server;\n\n\troot /var/www/html;\n\tindex index.html index.htm index.nginx-debian.html;\n\n\tserver_name _;\n\n\tlocation / {\n\t\ttry_files $uri $uri/ =404;\n\t}\n}\n',
      { minutesAgo: 70 },
    )
    b.unitState('nginx', { enabled: true, state: 'failed' })
    b.install('cups')
    b.unitState('cups.socket', { enabled: true, state: 'active' })
    b.unitState('cups.path', { enabled: true, state: 'active' })
    b.unitState('cups', { enabled: true, state: 'active' })
    b.unit('myapp.service', {
      file: myappUnit('info'),
      path: '/etc/systemd/system/myapp.service',
      binary: '/usr/local/bin/myapp',
      enabled: true,
      state: 'active',
      sinceMinutesAgo: 44,
    })
    b.file('/etc/systemd/system/myapp.service', myappUnit('debug'), { minutesAgo: 9 })
    b.login('learner')
  },
  hints: [
    'Enabled only means “start at boot”. `systemctl status nginx` and `journalctl -u nginx -b` show why the start failed. `systemctl status cups` lists `TriggeredBy:` units. `systemctl status myapp` warns when a unit file changed on disk.',
    'nginx can test its own configuration: `sudo nginx -t`. Fix the line it names (Files panel, or `sudo sed -i`), then start it. `stop` and `disable` leave `cups.socket` and `cups.path` able to start cups; `mask` works on several units at once. A changed unit file needs `daemon-reload`, and `daemon-reload` restarts nothing.',
    '`sudo sed -i "s/listn/listen/" /etc/nginx/sites-available/default`, `sudo nginx -t`, `sudo systemctl start nginx`; `sudo systemctl mask --now cups.service cups.socket cups.path`; `sudo systemctl daemon-reload` then `sudo systemctl restart myapp`.',
  ],
  checks: [
    {
      id: 'nginx',
      label: 'nginx is running and still enabled',
      test: (p) => {
        const u = p.unit('nginx')
        return u?.active === 'active' && u.enabled === 'enabled'
      },
    },
    {
      id: 'cups',
      label: 'cups.service, cups.socket and cups.path are all masked and stopped',
      test: (p) =>
        ['cups.service', 'cups.socket', 'cups.path'].every((n) => {
          const u = p.unit(n)
          return !!u && u.enabled === 'masked' && u.active !== 'active'
        }),
    },
    {
      id: 'apache',
      label: 'apache2 is still masked and not running',
      test: (p) => p.unit('apache2')?.enabled === 'masked' && p.unit('apache2')?.active !== 'active',
    },
    {
      id: 'myapp',
      label: 'myapp runs with LOG_LEVEL=debug and no reload is pending',
      test: (p) => {
        const u = p.unit('myapp')
        if (!u || u.active !== 'active' || u.needsReload || u.mainPid === null) return false
        return p.processes().find((x) => x.pid === u.mainPid)?.env.LOG_LEVEL === 'debug'
      },
    },
  ],
  solution: [
    {
      command: 'systemctl status nginx',
      why: '`enabled` on the Loaded line, `failed (Result: exit-code)` on the Active line: systemd tried at boot and the start failed.',
    },
    {
      command: 'journalctl -u nginx -b',
      why: 'The real error: `unknown directive "listn" in /etc/nginx/sites-enabled/default:5`.',
    },
    {
      command: 'sudo sed -i "s/listn/listen/" /etc/nginx/sites-available/default',
      why: 'Fix the typo in the file the symlink in `sites-enabled` points to.',
    },
    { command: 'sudo nginx -t', why: '`syntax is ok` and `test is successful`.' },
    { command: 'sudo systemctl start nginx', why: 'Now it starts, and it stays enabled for the next boot.' },
    {
      command: 'systemctl status cups',
      why: '`TriggeredBy: cups.socket cups.path`: those start cups again whenever a print request or a spool file appears.',
    },
    {
      command: 'sudo systemctl mask --now cups.service cups.socket cups.path',
      why: 'Links all three to `/dev/null` and stops them. Nothing can start cups now.',
    },
    {
      command: 'systemctl is-enabled apache2',
      why: '`masked`: leave it. `systemctl list-unit-files --state=masked` documents every masked unit.',
    },
    { command: 'systemctl status myapp', why: 'Warns that the unit file changed on disk.' },
    {
      command: 'sudo systemctl daemon-reload',
      why: 'systemd rereads unit files. This alone does not restart anything.',
    },
    { command: 'sudo systemctl restart myapp', why: 'The new process starts with `LOG_LEVEL=debug`.' },
    { command: 'systemctl show myapp -p Environment', why: '`Environment=LOG_LEVEL=debug`.' },
  ],
  learned:
    'Active and enabled are different questions: enabled-but-failed means systemd tried at boot and the start failed, and the journal (`journalctl -u NAME -b`) says why. `stop` and `disable` leave other triggers in place, so a socket or path unit can bring a service back; `mask` (here on the service and its triggers) makes every start impossible. After editing a unit file, `daemon-reload` makes systemd reread it, and only a `restart` makes the running service use it.',
  wrongAttempts: [
    {
      label: 'restarts nginx without fixing the configuration',
      commands: [
        'sudo systemctl restart nginx',
        'sudo systemctl mask --now cups.service cups.socket cups.path',
        'sudo systemctl daemon-reload',
        'sudo systemctl restart myapp',
      ],
    },
    {
      label: 'stops and disables cups, leaving its socket and path units',
      commands: [
        'sudo sed -i "s/listn/listen/" /etc/nginx/sites-available/default',
        'sudo systemctl start nginx',
        'sudo systemctl disable --now cups',
        'sudo systemctl daemon-reload',
        'sudo systemctl restart myapp',
      ],
    },
    {
      label: 'restarts myapp without daemon-reload',
      commands: [
        'sudo sed -i "s/listn/listen/" /etc/nginx/sites-available/default',
        'sudo systemctl start nginx',
        'sudo systemctl restart myapp',
        'sudo systemctl mask --now cups.service cups.socket cups.path',
      ],
    },
    {
      label: 'reloads systemd but never restarts myapp',
      commands: [
        'sudo sed -i "s/listn/listen/" /etc/nginx/sites-available/default',
        'sudo systemctl start nginx',
        'sudo systemctl mask --now cups.service cups.socket cups.path',
        'sudo systemctl daemon-reload',
      ],
    },
    {
      label: 'unmasks apache2',
      commands: [
        'sudo sed -i "s/listn/listen/" /etc/nginx/sites-available/default',
        'sudo systemctl unmask apache2',
        'sudo systemctl start nginx',
        'sudo systemctl mask --now cups.service cups.socket cups.path',
        'sudo systemctl daemon-reload',
        'sudo systemctl restart myapp',
      ],
    },
  ],
  files: ['/etc/nginx/sites-available/default', '/etc/systemd/system/myapp.service'],
}
