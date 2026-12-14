// systemd model: active vs enabled, symlinks, mask, daemon-reload, failures and the journal.
import { describe, expect, it } from 'vitest'
import { createBaseMachine } from './image'
import { LabBuilderImpl } from './builder'
import { createProbe } from './probe'
import { stripAnsi } from './util'
import type { LabBuilder } from './lab-api'

function machine(extra?: (b: LabBuilder) => void) {
  const m = createBaseMachine('web1')
  const b = new LabBuilderImpl(m)
  b.user('learner', { groups: ['adm', 'sudo'] })
  extra?.(b)
  b.login('learner')
  const run = (line: string) => stripAnsi(m.run(line).output)
  return { m, run, p: createProbe(m) }
}

const nginx = (b: LabBuilder) => {
  b.install('nginx')
  b.unitState('nginx', { enabled: false, state: 'inactive' })
}

describe('enable, disable, start, stop', () => {
  it('keeps active and enabled independent', () => {
    const { run, p } = machine(nginx)
    expect(run('sudo systemctl start nginx')).toBe('')
    expect(p.unit('nginx')).toMatchObject({ active: 'active', enabled: 'disabled' })
    expect(run('systemctl is-active nginx; systemctl is-enabled nginx')).toBe('active\ndisabled\n')
    expect(run('sudo systemctl enable nginx')).toBe(
      'Synchronizing state of nginx.service with SysV service script with /lib/systemd/systemd-sysv-install.\nExecuting: /lib/systemd/systemd-sysv-install enable nginx\nCreated symlink /etc/systemd/system/multi-user.target.wants/nginx.service → /lib/systemd/system/nginx.service.\n',
    )
    expect(p.readlink('/etc/systemd/system/multi-user.target.wants/nginx.service')).toBe(
      '/lib/systemd/system/nginx.service',
    )
    run('sudo systemctl stop nginx')
    expect(p.unit('nginx')).toMatchObject({ active: 'inactive', enabled: 'enabled' })
    expect(run('sudo systemctl disable nginx').split('\n')[2]).toBe(
      'Removed /etc/systemd/system/multi-user.target.wants/nginx.service.',
    )
    expect(p.unit('nginx')?.enabled).toBe('disabled')
  })

  it('enable --now and disable --now do both', () => {
    const { run, p } = machine(nginx)
    run('sudo systemctl enable --now nginx')
    expect(p.unit('nginx')).toMatchObject({ active: 'active', enabled: 'enabled' })
    run('sudo systemctl disable --now nginx')
    expect(p.unit('nginx')).toMatchObject({ active: 'inactive', enabled: 'disabled' })
  })

  it('needs root to change state', () => {
    const { run } = machine(nginx)
    expect(run('systemctl start nginx')).toBe(
      "Failed to start nginx.service: Interactive authentication required.\nSee system logs and 'systemctl status nginx.service' for details.\n",
    )
    expect(run('systemctl enable nginx')).toBe(
      'Failed to enable unit: Interactive authentication required.\n',
    )
  })

  it('reports unknown units', () => {
    const { run } = machine()
    expect(run('sudo systemctl start nope')).toBe(
      'Failed to start nope.service: Unit nope.service not found.\n',
    )
    expect(run('systemctl status nope')).toBe('Unit nope.service could not be found.\n')
    expect(run('systemctl is-enabled nope')).toBe(
      'Failed to get unit file state for nope.service: No such file or directory\n',
    )
  })
})

describe('mask', () => {
  it('links the unit to /dev/null and blocks every start', () => {
    const { run, p } = machine(nginx)
    expect(run('sudo systemctl mask nginx')).toBe(
      'Created symlink /etc/systemd/system/nginx.service → /dev/null.\n',
    )
    expect(p.readlink('/etc/systemd/system/nginx.service')).toBe('/dev/null')
    expect(run('sudo systemctl start nginx')).toBe(
      'Failed to start nginx.service: Unit nginx.service is masked.\n',
    )
    expect(run('sudo systemctl enable nginx')).toBe(
      'Failed to enable unit: Unit file /etc/systemd/system/nginx.service is masked.\n',
    )
    expect(run('systemctl is-enabled nginx')).toBe('masked\n')
    expect(run('systemctl status nginx')).toBe(
      '○ nginx.service\n     Loaded: masked (Reason: Unit nginx.service is masked.)\n     Active: inactive (dead)\n',
    )
    expect(run('sudo systemctl unmask nginx')).toBe('Removed /etc/systemd/system/nginx.service.\n')
    expect(run('sudo systemctl start nginx; systemctl is-active nginx')).toBe('active\n')
  })

  it('does not stop a running unit unless --now is given', () => {
    const { run, p } = machine((b) => {
      b.install('nginx')
      b.unitState('nginx', { enabled: true, state: 'active' })
    })
    run('sudo systemctl mask nginx')
    expect(p.unit('nginx')?.active).toBe('active')
    run('sudo systemctl mask --now nginx')
    expect(p.unit('nginx')?.active).toBe('inactive')
  })

  it('refuses to mask a unit file that lives in /etc/systemd/system', () => {
    const { run } = machine((b) =>
      b.unit('myapp', {
        file: '[Service]\nExecStart=/usr/local/bin/myapp\n[Install]\nWantedBy=multi-user.target\n',
        path: '/etc/systemd/system/myapp.service',
      }),
    )
    expect(run('sudo systemctl mask myapp')).toBe(
      'Failed to mask unit: File /etc/systemd/system/myapp.service already exists.\n',
    )
  })
})

describe('sockets and Also=', () => {
  it('warns that a stopped service can still be activated, and disable follows Also=', () => {
    const { run, p } = machine((b) => {
      b.install('cups')
      b.unitState('cups.socket', { enabled: true, state: 'active' })
      b.unitState('cups.path', { enabled: true, state: 'active' })
      b.unitState('cups', { enabled: true, state: 'active' })
    })
    expect(run('sudo systemctl stop cups')).toBe(
      'Warning: Stopping cups.service, but it can still be activated by:\n  cups.path\n  cups.socket\n',
    )
    run('sudo systemctl disable cups')
    expect(p.unit('cups.socket')?.enabled).toBe('disabled')
    expect(p.unit('cups.socket')?.active).toBe('active')
  })
})

describe('daemon-reload', () => {
  const unit = (level: string) =>
    `[Unit]\nDescription=My app\n\n[Service]\nExecStart=/usr/local/bin/myapp\nEnvironment=LOG_LEVEL=${level}\n\n[Install]\nWantedBy=multi-user.target\n`
  const setup = (b: LabBuilder) => {
    b.unit('myapp', {
      file: unit('info'),
      path: '/etc/systemd/system/myapp.service',
      binary: '/usr/local/bin/myapp',
      enabled: true,
      state: 'active',
    })
    b.file('/etc/systemd/system/myapp.service', unit('debug'))
  }
  const envOf = (p: ReturnType<typeof createProbe>) =>
    p.processes().find((x) => x.pid === p.unit('myapp')?.mainPid)?.env.LOG_LEVEL

  it('restart without daemon-reload keeps the old unit and warns', () => {
    const { run, p } = machine(setup)
    expect(p.unit('myapp')?.needsReload).toBe(true)
    expect(run('sudo systemctl restart myapp')).toBe(
      "Warning: The unit file, source configuration file or drop-ins of myapp.service changed on disk. Run 'systemctl daemon-reload' to reload units.\n",
    )
    expect(envOf(p)).toBe('info')
  })

  it('daemon-reload rereads the file but restarts nothing', () => {
    const { run, p } = machine(setup)
    run('sudo systemctl daemon-reload')
    expect(p.unit('myapp')).toMatchObject({ needsReload: false, loadedEnv: { LOG_LEVEL: 'debug' } })
    expect(envOf(p)).toBe('info')
    run('sudo systemctl restart myapp')
    expect(envOf(p)).toBe('debug')
    expect(run('systemctl show myapp -p Environment')).toBe('Environment=LOG_LEVEL=debug\n')
  })
})

describe('failures and the journal', () => {
  const broken = (b: LabBuilder) => {
    b.install('nginx')
    b.file('/etc/nginx/sites-available/default', 'server {\n\tlistn 80;\n}\n')
    b.unitState('nginx', { enabled: true, state: 'failed' })
  }

  it('a failed start leaves the unit failed with the reason in the journal', () => {
    const { run, p } = machine(broken)
    expect(p.unit('nginx')).toMatchObject({ active: 'failed', enabled: 'enabled' })
    const status = run('systemctl status nginx')
    expect(status).toMatch(/^× nginx\.service - A high performance web server and a reverse proxy server\n/)
    expect(status).toContain('     Active: failed (Result: exit-code) since Mon 2026-12-14 08:13:05 UTC; 4')
    expect(run('journalctl -u nginx --no-pager')).toContain('nginx[')
    expect(run('journalctl -u nginx --no-pager')).toContain(
      'nginx: [emerg] unknown directive "listn" in /etc/nginx/sites-enabled/default:2',
    )
    expect(run('sudo systemctl start nginx')).toBe(
      'Job for nginx.service failed because the control process exited with error code.\nSee "systemctl status nginx.service" and "journalctl -xeu nginx.service" for details.\n',
    )
    expect(run('systemctl list-units --failed').split('\n').slice(0, 2)).toEqual([
      '  UNIT          LOAD   ACTIVE SUB    DESCRIPTION',
      '● nginx.service loaded failed failed A high performance web server and a reverse proxy server',
    ])
  })

  it('nginx -t reports the error and success the way nginx does', () => {
    const { run } = machine(broken)
    expect(run('sudo nginx -t')).toBe(
      'nginx: [emerg] unknown directive "listn" in /etc/nginx/sites-enabled/default:2\nnginx: configuration file /etc/nginx/nginx.conf test failed\n',
    )
    run('sudo sed -i "s/listn/listen/" /etc/nginx/sites-available/default')
    expect(run('sudo nginx -t')).toBe(
      'nginx: the configuration file /etc/nginx/nginx.conf syntax is ok\nnginx: configuration file /etc/nginx/nginx.conf test is successful\n',
    )
    expect(run('sudo systemctl start nginx; systemctl is-active nginx')).toBe('active\n')
  })

  it('journalctl hides system messages from users outside adm and systemd-journal', () => {
    const { run } = machine((b) => b.user('guest'))
    run('su - guest')
    expect(run('journalctl')).toBe(
      "Hint: You are currently not seeing messages from other users and the system.\n      Users in groups 'adm', 'systemd-journal' can see all messages.\n      Pass -q to turn off this notice.\n-- No entries --\n",
    )
  })

  it('a main process killed with SIGKILL leaves the unit failed', () => {
    const { run, p } = machine((b) => {
      b.install('nginx')
      b.unitState('nginx', { enabled: true, state: 'active' })
    })
    run(`sudo kill -9 ${p.unit('nginx')?.mainPid}`)
    expect(p.unit('nginx')?.active).toBe('failed')
  })
})
