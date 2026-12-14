import type { LabMeta } from '../types'
import type { LabDefinition } from '../lab-types'

export const meta: LabMeta = {
  id: 'path-and-bin',
  title: 'PATH and your own ~/bin',
  lesson: 'processes-and-environment/path-and-command-lookup',
  kind: 'starter',
  difficulty: 'core',
  minutes: 12,
  objective:
    'Install a script so it runs by name, now and after the next login, without breaking or weakening PATH.',
  order: 7,
}

const H = '/home/learner'
const GREET = '#!/bin/bash\necho "Hello from $(hostname), $USER"\n'

export const lab: LabDefinition = {
  story:
    'You wrote a helper called `greet` and keep typing `~/tools/greet`. You want to type just `greet`, from any directory, today and after every future login.\n\nThe shell only finds a bare name by searching the directories in `PATH`, left to right, first match wins. The current directory is deliberately not in that list.',
  tasks: [
    'Put `greet` in `~/bin` and make it executable.',
    'Make `greet` work by name in this shell.',
    'Make sure it also works after you log in again.',
    'Keep the system commands working, and do not add `.` to `PATH`.',
  ],
  setup(b) {
    b.hostname('web1')
    b.user('learner', { groups: ['adm', 'sudo'] })
    b.dir(`${H}/tools`, { owner: 'learner' })
    b.file(`${H}/tools/greet`, GREET, { owner: 'learner', mode: 0o644 })
    b.login('learner')
  },
  hints: [
    'Try `greet`, then `~/tools/greet`, and read each error. `echo $PATH` shows the search list; `type greet` tells you how the shell would resolve the name.',
    'A file must be executable to be found and run (`chmod +x`). Add a directory to the front of the search list while keeping the old list: `export PATH="$HOME/bin:$PATH"`. Look at `~/.profile`: Ubuntu’s default already adds `~/bin` at login when the directory exists.',
    '`mkdir ~/bin`, `cp ~/tools/greet ~/bin/`, `chmod +x ~/bin/greet`, `export PATH="$HOME/bin:$PATH"`, then `greet` and `type greet`. Never `export PATH=~/bin` (it replaces the list) or `PATH=.:$PATH`.',
  ],
  checks: [
    {
      id: 'installed',
      label: '~/bin/greet exists, is executable and starts with a shebang',
      test: (p) => {
        const s = p.stat(`${H}/bin/greet`)
        return (
          !!s &&
          s.type === 'file' &&
          (s.mode & 0o100) !== 0 &&
          (p.read(`${H}/bin/greet`) ?? '').startsWith('#!')
        )
      },
    },
    {
      id: 'now',
      label: 'This shell finds greet in ~/bin',
      test: (p) => p.lookup('greet') === `${H}/bin/greet`,
    },
    {
      id: 'system',
      label: 'System commands still resolve (ls, cat)',
      test: (p) =>
        /\/(usr\/)?bin\/ls$/.test(p.lookup('ls') ?? '') && /\/(usr\/)?bin\/cat$/.test(p.lookup('cat') ?? ''),
    },
    {
      id: 'nodot',
      label: 'PATH contains no . and no empty entry',
      test: (p) => {
        const parts = (p.shell().env.PATH ?? '').split(':')
        return !parts.some((d) => d === '' || d === '.' || d === './')
      },
    },
    {
      id: 'login',
      label: 'A fresh login finds greet too',
      test: (p) => p.freshLoginLookup('learner', 'greet') === `${H}/bin/greet`,
    },
  ],
  solution: [
    { command: 'greet', why: '`command not found`: the name is not in any `PATH` directory.' },
    { command: 'echo $PATH', why: 'The list of directories the shell searches, left to right.' },
    { command: 'mkdir ~/bin', why: 'The conventional place for your own programs.' },
    { command: 'cp ~/tools/greet ~/bin/', why: 'A copy of the script in the new directory.' },
    {
      command: 'chmod +x ~/bin/greet',
      why: 'Without `x` the search would find it but `execve` would refuse it.',
    },
    {
      command: 'export PATH="$HOME/bin:$PATH"',
      why: 'Prepends `~/bin` and keeps the old list. Putting it first means your version wins.',
    },
    { command: 'greet', why: 'Found by name now.' },
    {
      command: 'type greet',
      why: '`greet is hashed (/home/learner/bin/greet)`: bash found it in `~/bin` and remembers the location.',
    },
    {
      command: 'grep -n bin ~/.profile',
      why: 'Ubuntu’s default `~/.profile` adds `~/bin` to `PATH` at login if it exists, so future logins are covered.',
    },
  ],
  learned:
    'For a bare name the shell checks aliases, functions and builtins, then searches `PATH` left to right; the first executable match wins, and a name containing a slash skips the search. `.` is not in `PATH` on purpose, so a planted `ls` in a directory cannot hijack you. Add directories with `export PATH="$HOME/bin:$PATH"` and keep the old value. Ubuntu’s `~/.profile` already includes `~/bin` at login when it exists.',
  wrongAttempts: [
    {
      label: 'replaces PATH and breaks every other command',
      commands: ['mkdir ~/bin', 'cp ~/tools/greet ~/bin/', 'chmod +x ~/bin/greet', 'export PATH=~/bin'],
    },
    {
      label: 'adds the current directory to PATH',
      commands: ['chmod +x ~/tools/greet', 'export PATH=.:$PATH', 'cd ~/tools'],
    },
    {
      label: 'forgets the execute bit',
      commands: ['mkdir ~/bin', 'cp ~/tools/greet ~/bin/', 'export PATH="$HOME/bin:$PATH"'],
    },
  ],
  files: ['/home/learner/tools/greet', '/home/learner/.profile'],
}
