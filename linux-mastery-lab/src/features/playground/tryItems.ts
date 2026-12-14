// "Things to try" in the playground, grouped by topic. Every command runs on the playground machine
// (machine.ts); tryItems.test.ts replays them all through the engine. Paths use ~ so each item works
// whichever directory you are in.

export interface TryItem {
  command: string
  /** What the command shows or does, in a few words */
  what: string
  /** The command is meant to fail (it demonstrates an error) */
  fails?: boolean
  /** Lesson or command page to read next */
  learn?: string
}

export interface TryGroup {
  id: string
  title: string
  items: TryItem[]
}

export const TRY_GROUPS: TryGroup[] = [
  {
    id: 'look-around',
    title: 'Look around',
    items: [
      { command: 'pwd', what: 'Print the directory you are in' },
      { command: 'ls -l', what: 'List files with permissions, owner, size and date' },
      { command: 'ls -a', what: 'Include hidden files, whose names start with a dot' },
      { command: 'cat ~/notes.txt', what: 'Print a whole file' },
      { command: 'cd ~/project && ls -la', what: 'Move into the project and list everything in it' },
      { command: 'find ~ -name "*.sh"', what: 'Find every shell script under your home directory' },
    ],
  },
  {
    id: 'search-text',
    title: 'Search and count text',
    items: [
      { command: 'grep ERROR ~/logs/app.log', what: 'Show only the lines that contain ERROR' },
      { command: 'grep -c WARN ~/logs/app.log', what: 'Count the matching lines instead of printing them' },
      { command: 'grep -in timeout ~/logs/app.log', what: 'Ignore case and show line numbers' },
      { command: 'tail -n 5 ~/logs/app.log', what: 'The last five lines of the log' },
      { command: 'wc -l ~/logs/app.log', what: 'Count the lines in a file' },
      {
        command: 'cut -d" " -f1 ~/logs/access.log | sort | uniq -c | sort -rn',
        what: 'Rank the clients by number of requests',
      },
      { command: 'sort -t, -k3 -n ~/project/data/items.csv', what: 'Sort the stock list by quantity' },
    ],
  },
  {
    id: 'files',
    title: 'Files and directories',
    items: [
      { command: 'mkdir -p ~/practice/drafts', what: 'Create a directory and its parent in one go' },
      { command: 'cp ~/notes.txt ~/practice/notes.bak', what: 'Copy a file' },
      { command: 'mv ~/practice/notes.bak ~/practice/old-notes.txt', what: 'Rename (move) a file' },
      { command: 'ln -s ~/notes.txt ~/notes-link', what: 'Make a symbolic link to a file' },
      { command: 'echo "hello" >> ~/practice/greeting.txt', what: 'Append a line to a file, creating it' },
      { command: 'ls -lR ~/practice', what: 'List a directory and everything below it' },
      { command: 'rm -r ~/practice', what: 'Delete a directory tree (there is no recycle bin)' },
    ],
  },
  {
    id: 'permissions',
    title: 'Permissions',
    items: [
      { command: 'ls -l ~/deploy.sh', what: 'No x in the mode: the script is not executable' },
      { command: '~/deploy.sh', what: 'Try to run it: Permission denied', fails: true },
      { command: 'chmod u+x ~/deploy.sh', what: 'Give the owner execute permission' },
      { command: '~/deploy.sh', what: 'Run it again: now it works' },
      { command: 'stat ~/notes.txt', what: 'Mode, owner, inode and timestamps of a file' },
      { command: 'id', what: 'Your user, your primary group and your other groups' },
    ],
  },
  {
    id: 'processes',
    title: 'Processes and jobs',
    items: [
      { command: 'ps aux --sort=-%cpu | head -5', what: 'The busiest processes first' },
      { command: 'pgrep -a python3', what: 'Find a forgotten web server and its PID' },
      { command: 'pkill -f http.server', what: 'Stop it by matching its command line' },
      { command: 'sleep 60 &', what: 'Start a job in the background' },
      { command: 'jobs', what: 'List this shell’s background jobs' },
      { command: 'kill %1', what: 'Send SIGTERM to job 1' },
    ],
  },
  {
    id: 'services',
    title: 'Services and logs',
    items: [
      { command: 'systemctl status nginx', what: 'Is nginx running, and is it enabled at boot?' },
      { command: 'systemctl status inventory', what: 'An installed service that is stopped', fails: true },
      { command: 'sudo systemctl enable --now inventory', what: 'Start it now and at every boot' },
      { command: 'systemctl list-units --type=service', what: 'The services systemd has loaded' },
      { command: 'journalctl -u nginx', what: 'The journal entries of one unit' },
    ],
  },
  {
    id: 'packages',
    title: 'Packages',
    items: [
      { command: 'apt list --installed | grep nginx', what: 'Which nginx packages are installed' },
      { command: 'apt show nginx', what: 'A package’s version, size, dependencies and description' },
      { command: 'apt policy nginx', what: 'Installed and candidate versions, and where they come from' },
      { command: 'dpkg -l | grep nginx', what: 'The same question asked of dpkg' },
      { command: 'dpkg -S /usr/bin/grep', what: 'Which package owns a file' },
    ],
  },
  {
    id: 'system',
    title: 'System information',
    items: [
      { command: 'uname -a', what: 'Kernel name, release and architecture' },
      { command: 'cat /etc/os-release', what: 'Which distribution and version this is' },
      { command: 'df -h', what: 'Free space on each mounted filesystem' },
      { command: 'free -h', what: 'Memory and swap in use' },
      { command: 'uptime', what: 'How long since boot, and the load averages' },
    ],
  },
  {
    id: 'shell',
    title: 'Shell and environment',
    items: [
      { command: 'echo $HOME', what: 'Print a variable' },
      { command: 'echo $PATH', what: 'Where the shell looks for programs' },
      { command: 'type ls', what: 'How the shell resolves a name (here, an alias)' },
      { command: 'which grep', what: 'The program file a name runs' },
      { command: 'export GREETING=hello', what: 'Create an environment variable' },
      { command: 'printenv GREETING', what: 'Read it back from the environment' },
      { command: 'history | tail -5', what: 'Your last five commands' },
    ],
  },
]
