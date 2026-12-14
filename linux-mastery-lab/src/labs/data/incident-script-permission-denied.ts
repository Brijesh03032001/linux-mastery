import type { LabMeta } from '../types'
import type { LabDefinition } from '../lab-types'

export const meta: LabMeta = {
  id: 'incident-script-permission-denied',
  title: 'Four scripts that would not run',
  lesson: 'processes-and-environment/script-permission-denied',
  kind: 'incident',
  difficulty: 'core',
  minutes: 20,
  objective:
    'Four engineers, one error message, four different causes: missing x, a noexec mount, a parent directory and a stale group list, and CRLF line endings.',
  caseStudy: 'case-studies/script-permission-denied',
  order: 2,
}

const SCRIPT = '#!/bin/bash\necho hello\n'
const CRLF = '#!/bin/bash\r\necho hello\r\n'

export const lab: LabDefinition = {
  story:
    'Four engineers each wrote `fo.sh` with the same two lines, and each gets an error from `./fo.sh`. You are the administrator on **devbox** (`ops`, with sudo). Fix all four so each engineer can run their own script, without weakening the security that is in place.\n\n- **Ana**: `/home/ana/fo.sh` gives `bash: ./fo.sh: Permission denied`.\n- **Ben**: `/tmp/fo.sh` gives `bash: ./fo.sh: Permission denied`, although `ls -l` shows `rwxr-xr-x`.\n- **Chen**: `/srv/team/scripts/fo.sh` gives `Permission denied` too, also with `rwxr-xr-x`.\n- **Dev**: `/home/dev/fo.sh` gives `bash: ./fo.sh: /bin/bash^M: bad interpreter: No such file or directory`.',
  tasks: [
    'Ana: give the owner execute permission, nothing more.',
    'Ben: `/tmp` is mounted `noexec` on purpose and must stay that way. Give Ben a runnable copy at `/home/ben/fo.sh`, owned by ben.',
    'Chen: `/srv/team` is closed to non-members (750, group `devs`) and must stay closed. Fix Chen’s access the right way.',
    'Dev: fix the line endings and keep the script executable.',
  ],
  setup(b) {
    b.hostname('devbox')
    b.user('ops', { groups: ['adm', 'sudo'] })
    b.user('ana')
    b.user('ben')
    b.user('chen')
    b.user('dev')
    b.group('devs')
    b.install('dos2unix')
    b.file('/home/ana/fo.sh', SCRIPT, { owner: 'ana', mode: 0o644, minutesAgo: 30 })
    b.mount('/tmp', {
      source: 'tmpfs',
      fstype: 'tmpfs',
      options: 'rw,nosuid,nodev,noexec,relatime,size=1048576k,inode64',
      sizeBytes: 1024 ** 3,
    })
    b.file('/tmp/fo.sh', SCRIPT, { owner: 'ben', mode: 0o755, minutesAgo: 25 })
    b.dir('/srv/team', { owner: 'root', group: 'devs', mode: 0o750 })
    b.dir('/srv/team/scripts', { owner: 'chen', group: 'devs', mode: 0o755 })
    b.file('/srv/team/scripts/fo.sh', SCRIPT, { owner: 'chen', mode: 0o755, minutesAgo: 20 })
    b.file('/home/dev/fo.sh', CRLF, { owner: 'dev', mode: 0o755, minutesAgo: 15 })
    b.login('ops')
  },
  hints: [
    'Use the order from the case study: read the exact error, then `sudo ls -l` for the file’s bits, `namei -l PATH` for every directory on the way, `findmnt -T PATH` for mount options, and `file PATH` for line endings. `sudo -u NAME PATH` runs something as that engineer.',
    'Ana needs `u+x`. `noexec` beats any mode bit, so Ben’s script must live elsewhere. For Chen, `id chen` shows his groups; the parent directory needs `x` for his class, and group changes reach new logins only. CRLF makes the kernel look for an interpreter called `/bin/bash\\r`; `dos2unix` converts the file.',
    '`sudo chmod u+x /home/ana/fo.sh`; `sudo cp /tmp/fo.sh /home/ben/fo.sh` then `sudo chown ben:ben /home/ben/fo.sh`; `sudo usermod -aG devs chen`; `sudo dos2unix /home/dev/fo.sh`. Test each with `sudo -u ana /home/ana/fo.sh` and so on.',
  ],
  checks: [
    {
      id: 'ana',
      label: 'Ana can run her script, and it is not writable by others',
      test: (p) =>
        p.canExecute('ana', '/home/ana/fo.sh').ok &&
        ((p.stat('/home/ana/fo.sh')?.mode ?? 0o777) & 0o022) === 0,
    },
    {
      id: 'ben',
      label: 'Ben has a runnable copy at /home/ben/fo.sh that he owns',
      test: (p) => p.canExecute('ben', '/home/ben/fo.sh').ok && p.stat('/home/ben/fo.sh')?.owner === 'ben',
    },
    {
      id: 'noexec',
      label: '/tmp is still mounted noexec',
      test: (p) => !!p.mount('/tmp')?.options.includes('noexec') && p.mount('/tmp')?.target === '/tmp',
    },
    {
      id: 'chen',
      label: 'Chen (in a new login) can run his script',
      test: (p) => p.canExecute('chen', '/srv/team/scripts/fo.sh').ok,
    },
    {
      id: 'team',
      label: '/srv/team is still closed to non-members (750, group devs)',
      test: (p) => {
        const s = p.stat('/srv/team')
        return !!s && s.mode === 0o750 && s.group === 'devs'
      },
    },
    {
      id: 'dev',
      label: 'Dev’s script has Unix line endings and still runs',
      test: (p) =>
        !(p.read('/home/dev/fo.sh') ?? '\r').includes('\r') &&
        p.canExecute('dev', '/home/dev/fo.sh').ok &&
        p.stat('/home/dev/fo.sh')?.owner === 'dev',
    },
  ],
  solution: [
    {
      command: 'sudo ls -l /home/ana/fo.sh',
      why: 'Ana: `-rw-r--r--`. New files are 666 minus the umask, so no `x`. (Homes are 750 on Ubuntu 22.04, so even listing needs sudo.)',
    },
    { command: 'sudo chmod u+x /home/ana/fo.sh', why: 'Execute for the owner only.' },
    {
      command: 'findmnt -T /tmp',
      why: 'Ben: the mode is fine, but `/tmp` is a tmpfs mounted with `noexec`, a common hardening step.',
    },
    {
      command: 'sudo cp /tmp/fo.sh /home/ben/fo.sh',
      why: 'A copy on a filesystem that allows execution. (`bash /tmp/fo.sh` also works, because it needs only read.)',
    },
    {
      command: 'sudo chown ben:ben /home/ben/fo.sh',
      why: 'The copy was created by root; give it back to Ben.',
    },
    {
      command: 'namei -l /srv/team/scripts/fo.sh',
      why: 'Chen: the walk stops at `team`, `drwxr-x--- root devs`. Every parent directory needs `x` for your class.',
    },
    { command: 'id chen', why: 'Chen is not in `devs`.' },
    {
      command: 'sudo usermod -aG devs chen',
      why: 'Adds the group. Chen must log in again for his shell to carry it.',
    },
    {
      command: 'sudo -u chen /srv/team/scripts/fo.sh',
      why: 'A new process for Chen gets the new group list and prints `hello`.',
    },
    {
      command: 'sudo file /home/dev/fo.sh',
      why: 'Dev: `with CRLF line terminators`. The shebang line is really `#!/bin/bash\\r`.',
    },
    {
      command: 'sudo dos2unix /home/dev/fo.sh',
      why: 'Converts CRLF to LF in place, keeping owner and mode.',
    },
    { command: 'sudo -u dev /home/dev/fo.sh', why: '`hello`.' },
  ],
  learned:
    'The same message has several causes, so read it and check in order: the file’s own `x` and `r` bits (`ls -l`), execute on every parent directory (`namei -l`), the mount (`findmnt -T`, `noexec` wins over any mode), group membership and whether the session is fresh (`id`), and finally the file itself (`file`: CRLF turns the interpreter into `/bin/bash\\r`, which does not exist). Fix the cause, not the symptom: never remount `/tmp` exec or open a team directory to everyone to make one script run.',
  wrongAttempts: [
    {
      label: 'remounts /tmp exec for Ben',
      commands: [
        'sudo chmod u+x /home/ana/fo.sh',
        'sudo mount -o remount,exec /tmp',
        'sudo usermod -aG devs chen',
        'sudo dos2unix /home/dev/fo.sh',
      ],
    },
    {
      label: 'opens /srv/team to everyone for Chen',
      commands: [
        'sudo chmod u+x /home/ana/fo.sh',
        'sudo cp /tmp/fo.sh /home/ben/fo.sh',
        'sudo chown ben:ben /home/ben/fo.sh',
        'sudo chmod o+rx /srv/team',
        'sudo dos2unix /home/dev/fo.sh',
      ],
    },
    {
      label: 'uses chmod 777 on Ana’s script',
      commands: [
        'sudo chmod 777 /home/ana/fo.sh',
        'sudo cp /tmp/fo.sh /home/ben/fo.sh',
        'sudo chown ben:ben /home/ben/fo.sh',
        'sudo usermod -aG devs chen',
        'sudo dos2unix /home/dev/fo.sh',
      ],
    },
    {
      label: 'treats Dev’s error as a permission problem',
      commands: [
        'sudo chmod u+x /home/ana/fo.sh',
        'sudo cp /tmp/fo.sh /home/ben/fo.sh',
        'sudo chown ben:ben /home/ben/fo.sh',
        'sudo usermod -aG devs chen',
        'sudo chmod 755 /home/dev/fo.sh',
      ],
    },
  ],
  files: ['/home/dev/fo.sh'],
}
