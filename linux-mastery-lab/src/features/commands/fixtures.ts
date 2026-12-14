// Test fixtures: a small, realistic command index. The real library grows while it is being written,
// so tests that need many commands build them here.
import type { CommandEntry } from '@/content/types'

export function cmd(name: string, over: Partial<CommandEntry> = {}): CommandEntry {
  return {
    name,
    category: 'Working with files',
    summary: `Summary of ${name}.`,
    synopsis: `${name} [OPTION]... FILE...`,
    level: 'beginner',
    package: 'coreutils',
    related: [],
    lessons: [],
    aliases: [],
    tags: [],
    examples: [],
    ...over,
  }
}

export const FIXTURE: CommandEntry[] = [
  cmd('ls', {
    category: 'Navigating the filesystem',
    summary: 'List the files in a directory.',
    tags: ['list', 'directory'],
    examples: [
      { title: 'List with details', code: '$ ls -l\ntotal 4\n-rw-r--r-- 1 ana ana 12 Mar  3 10:15 a.txt' },
      { title: 'Include hidden files', code: '$ ls -a' },
    ],
  }),
  cmd('cd', {
    category: 'Navigating the filesystem',
    summary: 'Change the current directory.',
    package: 'bash (builtin)',
    examples: [{ title: 'Go home', code: '$ cd' }],
  }),
  cmd('pwd', {
    category: 'Navigating the filesystem',
    summary: 'Print the current working directory.',
    examples: [{ title: 'Where am I', code: '$ pwd\n/home/ana' }],
  }),
  cmd('cp', {
    summary: 'Copy files and directories.',
    examples: [{ title: 'Copy a file', code: '$ cp a b' }],
  }),
  cmd('rsync', {
    level: 'intermediate',
    summary: 'Copy files efficiently, locally or over SSH.',
    package: 'rsync',
    tags: ['copy', 'sync', 'backup'],
    examples: [{ title: 'Mirror a directory', code: '$ rsync -a src/ dst/' }],
  }),
  cmd('grep', {
    category: 'Viewing and searching text',
    summary: 'Print the lines that match a pattern.',
    package: 'grep',
    aliases: ['egrep', 'fgrep'],
    tags: ['search', 'regex'],
    examples: [
      { title: 'Count matching lines', code: '$ grep -c ERROR app.log\n7' },
      { title: 'Search a tree', code: '$ grep -rn TODO src/' },
    ],
  }),
  cmd('chmod', {
    category: 'Permissions and ownership',
    summary: 'Change who may read, write or execute a file or directory.',
    tags: ['permissions', 'mode', 'executable'],
    examples: [
      {
        title: 'Make a script executable',
        code: '$ chmod u+x deploy.sh\n$ ls -l deploy.sh\n-rwxr--r-- 1 ana',
      },
      { title: 'Set exact permissions with octal', code: '$ chmod 640 notes.txt' },
    ],
  }),
  cmd('strace', {
    category: 'Processes and jobs',
    level: 'advanced',
    summary: 'Trace the system calls a program makes.',
    package: 'strace',
    examples: [],
  }),
  cmd('tar', {
    category: 'Archives and compression',
    level: 'intermediate',
    summary: 'Create and extract archives.',
    package: 'tar',
    examples: [{ title: 'Create a compressed archive', code: '$ tar -czf backup.tgz dir/' }],
  }),
]
