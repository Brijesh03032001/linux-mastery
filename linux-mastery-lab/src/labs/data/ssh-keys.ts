import type { LabMeta } from '../types'
import type { LabDefinition } from '../lab-types'
import type { Probe } from '@/engine/lab-api'

export const meta: LabMeta = {
  id: 'ssh-keys',
  title: 'SSH keys and authorized_keys',
  lesson: 'networking-and-ssh/ssh',
  kind: 'starter',
  difficulty: 'core',
  minutes: 12,
  objective:
    'Create an Ed25519 key pair and install the public key for another account with permissions sshd accepts.',
  order: 12,
}

const H = '/home/learner'
const D = '/home/deploy'

const pubKey = (p: Probe) => (p.read(`${H}/.ssh/id_ed25519.pub`) ?? '').trim().split(/\s+/)[1] ?? null

export const lab: LabDefinition = {
  story:
    'A CI job will log in to this server as the `deploy` account, using a key that you create. Your task is the server-side setup: generate a key pair in your account and install its **public** half in `deploy`’s `authorized_keys`, with ownership and permissions that `sshd` will accept.\n\nThis lab has no network: the checks look at the files exactly as `sshd` would, including its `StrictModes` rule that ignores keys in files or directories others can write.',
  tasks: [
    'Generate an Ed25519 key pair at `~/.ssh/id_ed25519` (an empty passphrase is fine here).',
    'Install your public key in `/home/deploy/.ssh/authorized_keys`.',
    'Make `deploy` own `~deploy/.ssh` (mode 700) and `authorized_keys` (mode 600).',
  ],
  setup(b) {
    b.hostname('ci-target')
    b.user('learner', { groups: ['adm', 'sudo'] })
    b.user('deploy', { comment: 'CI deployments' })
    b.login('learner')
  },
  hints: [
    '`ssh-keygen -t ed25519` creates two files: the private key (never leaves your account) and `.pub`, the public key you hand out. Another user’s home is not yours, so installing the key needs `sudo`.',
    'Files created with `sudo` belong to root; `sshd` wants the user to own their `.ssh` and `authorized_keys`. Use `chown -R deploy:deploy` and `chmod 700` / `chmod 600`. `sudo tee -a FILE` appends as root (a plain `>>` redirect is opened by your own shell).',
    '`ssh-keygen -t ed25519 -f ~/.ssh/id_ed25519 -N ""`, `sudo mkdir -p /home/deploy/.ssh`, `cat ~/.ssh/id_ed25519.pub | sudo tee -a /home/deploy/.ssh/authorized_keys`, `sudo chown -R deploy:deploy /home/deploy/.ssh`, `sudo chmod 700 /home/deploy/.ssh`, `sudo chmod 600 /home/deploy/.ssh/authorized_keys`.',
  ],
  checks: [
    {
      id: 'keypair',
      label: 'Your key pair exists and the private key is mode 600',
      test: (p) => {
        const priv = p.stat(`${H}/.ssh/id_ed25519`)
        return (
          !!priv &&
          priv.owner === 'learner' &&
          priv.mode === 0o600 &&
          !!pubKey(p) &&
          (p.read(`${H}/.ssh/id_ed25519.pub`) ?? '').startsWith('ssh-ed25519 ')
        )
      },
    },
    {
      id: 'installed',
      label: 'deploy’s authorized_keys contains your public key',
      test: (p) => {
        const k = pubKey(p)
        return (
          !!k && (p.read(`${D}/.ssh/authorized_keys`) ?? '').split('\n').some((l) => l.split(/\s+/)[1] === k)
        )
      },
    },
    {
      id: 'noprivate',
      label: 'No private key was copied into authorized_keys',
      test: (p) => !(p.read(`${D}/.ssh/authorized_keys`) ?? '').includes('PRIVATE KEY'),
    },
    {
      id: 'sshdir',
      label: '~deploy/.ssh is owned by deploy with mode 700',
      test: (p) => {
        const s = p.stat(`${D}/.ssh`)
        return !!s && s.owner === 'deploy' && s.mode === 0o700
      },
    },
    {
      id: 'authkeys',
      label: 'authorized_keys is owned by deploy with mode 600',
      test: (p) => {
        const s = p.stat(`${D}/.ssh/authorized_keys`)
        return !!s && s.owner === 'deploy' && s.mode === 0o600
      },
    },
    {
      id: 'home',
      label: 'deploy’s home is not writable by group or others',
      test: (p) => ((p.stat(D)?.mode ?? 0o777) & 0o022) === 0,
    },
  ],
  solution: [
    {
      command: 'ssh-keygen -t ed25519 -f ~/.ssh/id_ed25519 -N ""',
      why: 'Creates `~/.ssh` (700), the private key (600) and the public key (644). `-N ""` sets an empty passphrase for this lab.',
    },
    {
      command: 'cat ~/.ssh/id_ed25519.pub',
      why: 'One line: type, key material, comment. This is the only half you ever copy.',
    },
    { command: 'sudo mkdir -p /home/deploy/.ssh', why: 'Another account’s home: root has to create it.' },
    {
      command: 'cat ~/.ssh/id_ed25519.pub | sudo tee -a /home/deploy/.ssh/authorized_keys',
      why: '`tee` runs as root and appends; a `>>` redirect would be opened by your shell and refused.',
    },
    {
      command: 'sudo chown -R deploy:deploy /home/deploy/.ssh',
      why: 'sudo created both as root; sshd expects the user to own them.',
    },
    { command: 'sudo chmod 700 /home/deploy/.ssh', why: 'Only the owner may enter or change the directory.' },
    {
      command: 'sudo chmod 600 /home/deploy/.ssh/authorized_keys',
      why: 'Not writable by anyone else, or StrictModes ignores the file.',
    },
    {
      command: 'sudo ls -la /home/deploy/.ssh',
      why: '`drwx------ deploy deploy .` and `-rw------- deploy deploy authorized_keys`.',
    },
  ],
  learned:
    'Public-key login works because the server holds only your public key in `authorized_keys`; it challenges you, you sign with the private key, and the private key never leaves your machine. `sshd` is strict about the files: `~/.ssh` 700, `authorized_keys` 600, both owned by the user, and a home directory others cannot write, otherwise the key is silently ignored and you see `Permission denied (publickey)`. Files you create with `sudo` belong to root until you `chown` them.',
  wrongAttempts: [
    {
      label: 'copies the key as root and leaves root ownership',
      commands: [
        'ssh-keygen -t ed25519 -f ~/.ssh/id_ed25519 -N ""',
        'sudo mkdir -p /home/deploy/.ssh',
        'sudo cp ~/.ssh/id_ed25519.pub /home/deploy/.ssh/authorized_keys',
      ],
    },
    {
      label: 'copies the private key',
      commands: [
        'ssh-keygen -t ed25519 -f ~/.ssh/id_ed25519 -N ""',
        'sudo mkdir -p /home/deploy/.ssh',
        'sudo cp ~/.ssh/id_ed25519 /home/deploy/.ssh/authorized_keys',
        'sudo chown -R deploy:deploy /home/deploy/.ssh',
        'sudo chmod 700 /home/deploy/.ssh',
        'sudo chmod 600 /home/deploy/.ssh/authorized_keys',
      ],
    },
    {
      label: 'opens everything with 777',
      commands: [
        'ssh-keygen -t ed25519 -f ~/.ssh/id_ed25519 -N ""',
        'sudo mkdir -p /home/deploy/.ssh',
        'cat ~/.ssh/id_ed25519.pub | sudo tee -a /home/deploy/.ssh/authorized_keys',
        'sudo chown -R deploy:deploy /home/deploy/.ssh',
        'sudo chmod -R 777 /home/deploy/.ssh',
      ],
    },
  ],
}
