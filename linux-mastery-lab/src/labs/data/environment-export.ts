import type { LabMeta } from '../types'
import type { LabDefinition } from '../lab-types'

export const meta: LabMeta = {
  id: 'environment-export',
  title: 'Environment variables and export',
  lesson: 'processes-and-environment/environment-variables',
  kind: 'starter',
  difficulty: 'intro',
  minutes: 10,
  objective:
    'Make variables reach child processes, load a file into the current shell, remove a stale one and make a setting permanent.',
  order: 6,
}

const H = '/home/learner'
const CONFIG = '# Settings for the staging deployment\nexport APP_ENV=staging\nexport APP_PORT=8080\n'
const DEPLOY =
  '#!/bin/bash\n# Prints the settings it received from its parent\necho "APP_ENV=${APP_ENV:-<unset>} APP_PORT=${APP_PORT:-<unset>} LOG_LEVEL=${LOG_LEVEL:-<unset>}"\necho "HTTP_PROXY=${HTTP_PROXY:-<unset>}"\n'

export const lab: LabDefinition = {
  story:
    'The deployment helper `~/app/deploy.sh` reads `APP_ENV`, `APP_PORT` and `LOG_LEVEL` from its environment and prints what it received. Right now it sees almost nothing. A teammate also left an old `HTTP_PROXY` in your session that points at a proxy that no longer exists.\n\nRemember the rule from the lesson: the environment flows down, from parent to child, as a copy. Never up.',
  tasks: [
    'Load `~/app/config.env` into your current shell, so its exports apply here.',
    'Set `LOG_LEVEL=debug` so that child processes such as `deploy.sh` see it.',
    'Remove `HTTP_PROXY` from your environment.',
    'Make `LOG_LEVEL=debug` permanent for future logins.',
  ],
  setup(b) {
    b.user('learner', { groups: ['adm', 'sudo'] })
    b.dir(`${H}/app`, { owner: 'learner' })
    b.file(`${H}/app/config.env`, CONFIG, { owner: 'learner', mode: 0o644 })
    b.file(`${H}/app/deploy.sh`, DEPLOY, { owner: 'learner', mode: 0o755 })
    b.env('HTTP_PROXY', 'http://10.0.0.99:3128')
    b.login('learner')
  },
  hints: [
    'Run `~/app/deploy.sh` and `env | grep -E "APP|LOG|PROXY"` to see what a child receives. A script you run is a child process: whatever it sets disappears when it exits.',
    '`source FILE` (or `. FILE`) runs the file in the current shell. `NAME=value` alone creates a shell variable that children do not see; `export NAME=value` puts it in the environment. `unset NAME` removes a variable. Login shells read `~/.profile`.',
    '`source ~/app/config.env`, `export LOG_LEVEL=debug`, `unset HTTP_PROXY`, `echo "export LOG_LEVEL=debug" >> ~/.profile`, then `~/app/deploy.sh` to confirm.',
  ],
  checks: [
    {
      id: 'sourced',
      label: 'APP_ENV=staging and APP_PORT=8080 are exported in your current shell',
      test: (p) => {
        const e = p.shell().env
        return e.APP_ENV === 'staging' && e.APP_PORT === '8080'
      },
    },
    {
      id: 'exported',
      label: 'LOG_LEVEL=debug is exported, so children see it',
      test: (p) => p.shell().env.LOG_LEVEL === 'debug',
    },
    {
      id: 'unset',
      label: 'HTTP_PROXY is gone from your shell',
      test: (p) => !('HTTP_PROXY' in p.shell().vars),
    },
    {
      id: 'permanent',
      label: 'A fresh login gets LOG_LEVEL=debug in its environment',
      test: (p) => p.freshLoginEnv('learner').LOG_LEVEL === 'debug',
    },
  ],
  solution: [
    {
      command: '~/app/deploy.sh',
      why: 'The child sees only `HTTP_PROXY`: nothing else is in your environment yet.',
    },
    {
      command: 'bash ~/app/config.env',
      why: 'Runs the file in a child shell. Its exports vanish when that child exits, so this does not help.',
    },
    {
      command: 'source ~/app/config.env',
      why: 'Runs the file in the current shell, so its `export` lines apply here.',
    },
    {
      command: 'LOG_LEVEL=debug',
      why: "A shell variable only. `bash -c 'echo $LOG_LEVEL'` prints an empty line.",
    },
    { command: 'export LOG_LEVEL', why: 'Marks it for export: children now receive a copy.' },
    {
      command: 'unset HTTP_PROXY',
      why: 'Removes the variable entirely. `export HTTP_PROXY=` would leave it set, just empty.',
    },
    {
      command: 'echo "export LOG_LEVEL=debug" >> ~/.profile',
      why: 'Login shells read `~/.profile`, so every future login exports it.',
    },
    { command: '~/app/deploy.sh', why: 'Now the child prints staging, 8080, debug, and no proxy.' },
  ],
  learned:
    'Environment variables are named strings that a process inherits from its parent as a copy. Only exported variables are passed on (`export NAME=value`); a plain `NAME=value` stays in the current shell. A child can never change its parent, which is why running a settings file does nothing and `source` is needed. `unset` removes a variable, and lines in `~/.profile` apply to every new login shell.',
  wrongAttempts: [
    {
      label: 'runs the settings file as a child',
      commands: [
        'bash ~/app/config.env',
        'export LOG_LEVEL=debug',
        'unset HTTP_PROXY',
        'echo "export LOG_LEVEL=debug" >> ~/.profile',
      ],
    },
    {
      label: 'sets LOG_LEVEL without export',
      commands: [
        'source ~/app/config.env',
        'LOG_LEVEL=debug',
        'unset HTTP_PROXY',
        'echo "LOG_LEVEL=debug" >> ~/.profile',
      ],
    },
    {
      label: 'empties HTTP_PROXY instead of removing it',
      commands: [
        'source ~/app/config.env',
        'export LOG_LEVEL=debug',
        'export HTTP_PROXY=',
        'echo "export LOG_LEVEL=debug" >> ~/.profile',
      ],
    },
    {
      label: 'never makes it permanent',
      commands: ['source ~/app/config.env', 'export LOG_LEVEL=debug', 'unset HTTP_PROXY'],
    },
  ],
  files: ['/home/learner/app/config.env', '/home/learner/.profile'],
}
