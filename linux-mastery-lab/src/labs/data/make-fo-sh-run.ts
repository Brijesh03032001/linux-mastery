import type { LabMeta } from '../types'
import type { LabDefinition } from '../lab-types'

export const meta: LabMeta = {
  id: 'make-fo-sh-run',
  title: 'Make fo.sh run',
  lesson: 'processes-and-environment/script-permission-denied',
  kind: 'starter',
  difficulty: 'intro',
  minutes: 8,
  objective: 'Turn “Permission denied” into a running script with the smallest safe permission change.',
  order: 3,
}

const H = '/home/learner'
const SCRIPT = '#!/bin/bash\necho hello\necho "fo.sh ran at $(date)" >> ~/fo.log\n'

export const lab: LabDefinition = {
  story:
    'You wrote a tiny script, `fo.sh`, in your home directory. When you run it with `./fo.sh` the shell answers `bash: ./fo.sh: Permission denied`. This is interview question 7 in its natural habitat.\n\nWhen the script runs, it greets you and appends a line to `~/fo.log`, which is how the checks know it really ran.',
  tasks: [
    'Find out why `./fo.sh` is refused.',
    'Fix it with the smallest permission change that works.',
    'Run it as a program: `./fo.sh`.',
  ],
  setup(b) {
    b.user('learner', { groups: ['adm', 'sudo'] })
    b.file(`${H}/fo.sh`, SCRIPT, { owner: 'learner', mode: 0o644, minutesAgo: 6 })
    b.login('learner')
  },
  hints: [
    'Run it once and read the exact error. Then look at the file’s permission bits with `ls -l fo.sh`. Who may read, write and execute it?',
    'New files are created as 666 minus the umask (022), so 644: nobody has `x`. `chmod` adds bits. Remember `./`: the current directory is not in `PATH`.',
    '`chmod u+x fo.sh` (or `chmod +x fo.sh`, or `chmod 755 fo.sh`), then `./fo.sh`. Avoid `chmod 777`: it lets everyone change your script.',
  ],
  checks: [
    {
      id: 'x',
      label: 'fo.sh has the execute bit for its owner',
      test: (p) => ((p.stat(`${H}/fo.sh`)?.mode ?? 0) & 0o100) !== 0,
    },
    {
      id: 'safe',
      label: 'fo.sh is not writable by group or others',
      test: (p) => ((p.stat(`${H}/fo.sh`)?.mode ?? 0o777) & 0o022) === 0,
    },
    {
      id: 'same',
      label: 'The script itself is unchanged',
      test: (p) => p.read(`${H}/fo.sh`) === SCRIPT && p.stat(`${H}/fo.sh`)?.owner === 'learner',
    },
    {
      id: 'ran',
      label: 'fo.sh ran and wrote ~/fo.log',
      test: (p) => /^fo\.sh ran at /m.test(p.read(`${H}/fo.log`) ?? ''),
    },
  ],
  solution: [
    {
      command: './fo.sh',
      why: 'Read the exact error: `Permission denied` means the kernel refused to execute the file (EACCES).',
    },
    {
      command: 'ls -l fo.sh',
      why: '`-rw-r--r--`: read and write for you, read for everyone else, and no `x` anywhere.',
    },
    {
      command: 'chmod u+x fo.sh',
      why: 'Adds execute for the owner only, the tightest fix. `chmod +x` or `chmod 755` would also be fine.',
    },
    { command: 'ls -l fo.sh', why: 'Now `-rwxr--r--`.' },
    {
      command: './fo.sh',
      why: 'The kernel reads the shebang `#!/bin/bash` and starts bash with the script. `./` gives an explicit path, so no PATH search happens.',
    },
    { command: 'cat ~/fo.log', why: 'Proof that the script ran.' },
  ],
  learned:
    'A new file has no execute bit because it is created as 666 minus the umask, so 644. `chmod u+x` (or `+x`, or `755`) fixes it, and `./fo.sh` runs it because the current directory is not in `PATH`. A script needs both `r` and `x`, since the interpreter must read it. `bash fo.sh` also works without `x`, because then bash is the program being executed. `chmod 777` is never the answer: it lets anyone rewrite your script.',
  wrongAttempts: [
    { label: 'runs it through bash but leaves it non-executable', commands: ['bash fo.sh'] },
    { label: 'opens it to the world with 777', commands: ['chmod 777 fo.sh', './fo.sh'] },
    { label: 'fixes the mode but never runs it', commands: ['chmod +x fo.sh'] },
    { label: 'forgets the ./', commands: ['chmod +x fo.sh', 'fo.sh'] },
  ],
  files: ['/home/learner/fo.sh'],
}
