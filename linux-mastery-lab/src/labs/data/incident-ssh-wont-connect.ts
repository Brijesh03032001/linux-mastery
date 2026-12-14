import type { LabMeta } from '../types'
import type { LabDefinition } from '../lab-types'
import type { Probe } from '@/engine/lab-api'

export const meta: LabMeta = {
  id: 'incident-ssh-wont-connect',
  title: 'SSH will not let me in',
  lesson: 'networking-and-ssh/ssh',
  kind: 'incident',
  difficulty: 'advanced',
  minutes: 20,
  objective:
    'From the serial console, fix the server-side causes: a dead sshd, key files sshd ignores, and a stale known_hosts entry removed the safe way.',
  caseStudy: 'case-studies/ssh-wont-connect',
  order: 4,
}

const H = '/home/ubuntu'
const LAPTOP_KEY =
  'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIK7Qm2s9Wv1xFh0cPZ3nVbJt8RkLqE4yUoTi5aXg6MdN you@laptop'
const CLOUD_KEY =
  'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIF0aRzP7mQx2Kc9Lb4Ns8Vd1Hy6Tj3Wu5Ge0Yo2Ip7Bf cloud-init-key'
const OLD_DB = '10.0.1.25 ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIGm4Hc2Vq8Zr1Ld7Ws3Tk9Pb6Ny0Fx5Ju2Ae8Ro4Ki1E'
const KNOWN_HOSTS = `github.com ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl
${OLD_DB}
10.0.1.30 ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIBs7Xd1Kq4Ng9Vm2Lr5Tc8Yh3Pw6Jz0Fa4Ue7Ob1Si2Q
`

const SSHD_BROKEN = `
# This is the sshd server system-wide configuration file.  See
# sshd_config(5) for more information.

Include /etc/ssh/sshd_config.d/*.conf

#Port 22
#AddressFamily any
#ListenAddress 0.0.0.0

#PermitRootLogin prohibit-password
#StrictModes yes
#MaxAuthTries 6

#PubkeyAuthentication yes

# To disable tunneled clear text passwords, change to no here!
PasswordAuthenticaton no
#PermitEmptyPasswords no

KbdInteractiveAuthentication no

UsePAM yes

X11Forwarding yes
PrintMotd no

# Allow client to pass locale environment variables
AcceptEnv LANG LC_*

# override default of no subsystems
Subsystem	sftp	/usr/lib/openssh/sftp-server
`

const keyOf = (line: string) => line.split(/\s+/)[1]
const authKeys = (p: Probe) => (p.read(`${H}/.ssh/authorized_keys`) ?? '').split('\n').map(keyOf)

export const lab: LabDefinition = {
  story:
    'You launched an Ubuntu instance, `203.0.113.10`, and SSH keeps failing. The security group is already fixed (attempt 1 was a timeout). You are now on the instance through the cloud provider’s serial console, logged in as `ubuntu` with sudo.\n\n- Attempt 2 said `Connection refused`: something is wrong with the SSH service itself.\n- Attempt 3 said `Permission denied (publickey)`. Your laptop’s public key is in `~/laptop-key.pub`; cloud-init installed a different one.\n- From this instance you also reach a database server, `10.0.1.25`, which was rebuilt yesterday. Its new host key fingerprint, read from its console, is in `~/db-hostkey.txt`. Connecting now prints `REMOTE HOST IDENTIFICATION HAS CHANGED!`.',
  tasks: [
    'Get the SSH service running again, and keep it enabled.',
    'Make sshd accept your laptop key for `ubuntu`, without removing the key that is already there.',
    'Fix the permissions `StrictModes` complains about.',
    'Remove the stale host key for `10.0.1.25`, keeping the other known hosts.',
  ],
  setup(b) {
    b.hostname('ip-203-0-113-10')
    b.user('ubuntu', { groups: ['adm', 'sudo'], comment: 'Ubuntu' })
    b.file('/etc/ssh/sshd_config', SSHD_BROKEN, { minutesAgo: 50 })
    b.unitState('ssh', { enabled: true, state: 'failed' })
    b.dir(H, { owner: 'ubuntu', mode: 0o775 })
    b.dir(`${H}/.ssh`, { owner: 'ubuntu', mode: 0o775 })
    b.file(`${H}/.ssh/authorized_keys`, `${CLOUD_KEY}\n`, { owner: 'ubuntu', mode: 0o664, minutesAgo: 55 })
    b.file(`${H}/.ssh/known_hosts`, KNOWN_HOSTS, { owner: 'ubuntu', mode: 0o644, minutesAgo: 60 * 24 * 12 })
    b.file(`${H}/laptop-key.pub`, `${LAPTOP_KEY}\n`, { owner: 'ubuntu', mode: 0o644, minutesAgo: 5 })
    b.file(
      `${H}/db-hostkey.txt`,
      '256 SHA256:3fN8Yc0x7Qm1Lr9Vb2Ws5Tk4Hp6Jd0Ze8Ga1Uo7Ki2E root@db01 (ED25519)\n',
      { owner: 'ubuntu', mode: 0o644, minutesAgo: 4 },
    )
    b.login('ubuntu')
  },
  hints: [
    'Work in protocol order: is the service up (`systemctl status ssh`, `journalctl -u ssh -b`), then is the server willing to use the key (`ls -ld ~ ~/.ssh`, `ls -l ~/.ssh`), then host trust. On Ubuntu the service is called `ssh`.',
    '`sudo sshd -t` validates `/etc/ssh/sshd_config` and names the bad line. sshd ignores `authorized_keys` when the home, `~/.ssh` or the file are writable by group or others. `>>` appends without destroying what is there. `ssh-keygen -R HOST` removes one host’s entry and keeps a backup.',
    'Fix the typo (`sudo sed -i "s/PasswordAuthenticaton/PasswordAuthentication/" /etc/ssh/sshd_config`), `sudo sshd -t`, `sudo systemctl start ssh`; `cat ~/laptop-key.pub >> ~/.ssh/authorized_keys`; `chmod 755 ~`, `chmod 700 ~/.ssh`, `chmod 600 ~/.ssh/authorized_keys`; `ssh-keygen -R 10.0.1.25`.',
  ],
  checks: [
    {
      id: 'sshd',
      label: 'ssh.service is running and enabled',
      test: (p) => {
        const u = p.unit('ssh')
        return u?.active === 'active' && u.enabled === 'enabled'
      },
    },
    {
      id: 'laptop',
      label: 'authorized_keys contains your laptop key',
      test: (p) => authKeys(p).includes(keyOf(LAPTOP_KEY)),
    },
    {
      id: 'kept',
      label: 'The key cloud-init installed is still there',
      test: (p) => authKeys(p).includes(keyOf(CLOUD_KEY)),
    },
    {
      id: 'modes',
      label: '~/.ssh is 700 and authorized_keys is 600, both owned by ubuntu',
      test: (p) => {
        const d = p.stat(`${H}/.ssh`)
        const f = p.stat(`${H}/.ssh/authorized_keys`)
        return (
          !!d && !!f && d.mode === 0o700 && f.mode === 0o600 && d.owner === 'ubuntu' && f.owner === 'ubuntu'
        )
      },
    },
    {
      id: 'home',
      label: 'The home directory is not writable by group or others',
      test: (p) => ((p.stat(H)?.mode ?? 0o777) & 0o022) === 0,
    },
    {
      id: 'known',
      label: 'known_hosts has no entry for 10.0.1.25 but keeps the others',
      test: (p) => {
        const hosts = (p.read(`${H}/.ssh/known_hosts`) ?? '').split('\n').map((l) => l.split(/\s+/)[0])
        return !hosts.includes('10.0.1.25') && hosts.includes('github.com') && hosts.includes('10.0.1.30')
      },
    },
  ],
  solution: [
    {
      command: 'systemctl status ssh',
      why: '`enabled` but `failed`: “refused” means the host answered and nothing was listening on port 22.',
    },
    { command: 'journalctl -u ssh -b', why: '`Bad configuration option: PasswordAuthenticaton` on line 18.' },
    {
      command: 'sudo sed -i "s/PasswordAuthenticaton/PasswordAuthentication/" /etc/ssh/sshd_config',
      why: 'Fix the typo.',
    },
    {
      command: 'sudo sshd -t',
      why: 'No output means the configuration is valid. Always test before restarting sshd.',
    },
    { command: 'sudo systemctl start ssh', why: 'sshd is listening again.' },
    {
      command: 'ls -ld ~ ~/.ssh ~/.ssh/authorized_keys',
      why: 'Group-writable home, `.ssh` and `authorized_keys`: with `StrictModes yes`, sshd ignores the keys and logs why.',
    },
    {
      command: 'cat ~/laptop-key.pub >> ~/.ssh/authorized_keys',
      why: 'Append, so the existing key keeps working.',
    },
    { command: 'chmod 755 ~', why: 'The home must not be writable by others.' },
    { command: 'chmod 700 ~/.ssh', why: 'Only you may enter or change it.' },
    { command: 'chmod 600 ~/.ssh/authorized_keys', why: 'Readable and writable by you only.' },
    {
      command: 'cat ~/db-hostkey.txt',
      why: 'You verified the new fingerprint through another channel, so the change is expected (the server was rebuilt), not an attack.',
    },
    {
      command: 'ssh-keygen -R 10.0.1.25',
      why: 'Removes only that host’s line and keeps `known_hosts.old` as a backup.',
    },
  ],
  learned:
    'Each SSH error names the layer that failed, in protocol order: timed out (network), refused (no sshd listening, often a config error that `sshd -t` and the journal reveal), host identification changed (trust), permission denied (authentication). Public-key login needs your key in `authorized_keys` and permissions sshd accepts: home not writable by others, `~/.ssh` 700, `authorized_keys` 600. A changed host key is a warning to verify through another channel; once verified, `ssh-keygen -R` removes just that entry.',
  wrongAttempts: [
    {
      label: 'restarts ssh without fixing the configuration',
      commands: [
        'sudo systemctl restart ssh',
        'cat ~/laptop-key.pub >> ~/.ssh/authorized_keys',
        'chmod 755 ~',
        'chmod 700 ~/.ssh',
        'chmod 600 ~/.ssh/authorized_keys',
        'ssh-keygen -R 10.0.1.25',
      ],
    },
    {
      label: 'overwrites authorized_keys and loses the existing key',
      commands: [
        'sudo sed -i "s/PasswordAuthenticaton/PasswordAuthentication/" /etc/ssh/sshd_config',
        'sudo systemctl start ssh',
        'cp ~/laptop-key.pub ~/.ssh/authorized_keys',
        'chmod 755 ~',
        'chmod 700 ~/.ssh',
        'chmod 600 ~/.ssh/authorized_keys',
        'ssh-keygen -R 10.0.1.25',
      ],
    },
    {
      label: 'deletes the whole known_hosts file',
      commands: [
        'sudo sed -i "s/PasswordAuthenticaton/PasswordAuthentication/" /etc/ssh/sshd_config',
        'sudo systemctl start ssh',
        'cat ~/laptop-key.pub >> ~/.ssh/authorized_keys',
        'chmod 755 ~',
        'chmod 700 ~/.ssh',
        'chmod 600 ~/.ssh/authorized_keys',
        'rm ~/.ssh/known_hosts',
      ],
    },
    {
      label: 'opens ~/.ssh with 777',
      commands: [
        'sudo sed -i "s/PasswordAuthenticaton/PasswordAuthentication/" /etc/ssh/sshd_config',
        'sudo systemctl start ssh',
        'cat ~/laptop-key.pub >> ~/.ssh/authorized_keys',
        'chmod -R 777 ~/.ssh',
        'ssh-keygen -R 10.0.1.25',
      ],
    },
  ],
  files: ['/etc/ssh/sshd_config', '/home/ubuntu/.ssh/authorized_keys', '/home/ubuntu/.ssh/known_hosts'],
}
