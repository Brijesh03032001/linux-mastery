import { describe, expect, it } from 'vitest'
import {
  analyzeCommand,
  canSimulate,
  extractCommands,
  MAX_QUEUED,
  parseFrom,
  parseQueuedCommands,
  playgroundHref,
  runnableCommands,
} from './commands'

describe('extractCommands', () => {
  it('takes the prompt lines and skips output', () => {
    const code = '$ chmod u+x deploy.sh\n$ ls -l deploy.sh\n-rwxr--r-- 1 ana ana 220 Mar  3 10:15 deploy.sh'
    expect(extractCommands(code, 'bash')).toEqual(['chmod u+x deploy.sh', 'ls -l deploy.sh'])
  })

  it('joins backslash continuations, with or without the "> " prompt', () => {
    expect(extractCommands('$ find . -name "*.log" \\\n>   -mtime +7\n./a.log')).toEqual([
      'find . -name "*.log" -mtime +7',
    ])
    expect(extractCommands('$ grep -r \\\n  TODO src')).toEqual(['grep -r TODO src'])
  })

  it('reads a block without prompts as one command per line, skipping comments', () => {
    expect(extractCommands('# make it private\nchmod 600 key\n\nls -l key', 'bash')).toEqual([
      'chmod 600 key',
      'ls -l key',
    ])
  })

  it('ignores non-shell blocks', () => {
    expect(extractCommands('$ ls', 'text')).toEqual([])
    expect(extractCommands('[Unit]\nDescription=x', 'ini')).toEqual([])
  })
})

describe('analyzeCommand', () => {
  const names = (l: string) => analyzeCommand(l).names

  it('finds every command of a pipeline and a list', () => {
    expect(names('cut -d" " -f1 access.log | sort | uniq -c | sort -rn')).toEqual([
      'cut',
      'sort',
      'uniq',
      'sort',
    ])
    expect(names('mkdir -p a && cd a; ls || echo no')).toEqual(['mkdir', 'cd', 'ls', 'echo'])
    expect(names('sleep 30 &')).toEqual(['sleep'])
  })

  it('does not mistake quoted text, redirections or assignments for commands', () => {
    expect(names('echo "a | b; c" > out.txt')).toEqual(['echo'])
    expect(names("grep 'x|y' f 2>/dev/null")).toEqual(['grep'])
    expect(names('LANG=C sort < in.txt > out.txt')).toEqual(['sort'])
    expect(names('ls missing 2>&1 | wc -l')).toEqual(['ls', 'wc'])
    expect(names('cmd &> log.txt')).toEqual(['cmd'])
    expect(names('ls # a comment | rm')).toEqual(['ls'])
  })

  it('looks through sudo, env, xargs and friends', () => {
    expect(names('sudo -u www-data cat /etc/x')).toEqual(['sudo', 'cat'])
    expect(names('sudo systemctl restart nginx')).toEqual(['sudo', 'systemctl'])
    expect(names('env -i FOO=1 printenv')).toEqual(['env', 'printenv'])
    expect(names('find . -name "*.tmp" | xargs -n 1 rm')).toEqual(['find', 'xargs', 'rm'])
    expect(names('nice -n 10 sort big.txt')).toEqual(['nice', 'sort'])
  })

  it('includes command substitutions', () => {
    expect(names('kill $(pgrep python3)')).toEqual(['kill', 'pgrep'])
    expect(names('echo "today is $(date +%A)"')).toEqual(['echo', 'date'])
    expect(names('echo `whoami`')).toEqual(['echo', 'whoami'])
  })

  it('handles for and if on one line', () => {
    expect(names('for f in *.log; do wc -l "$f"; done')).toEqual(['wc'])
    expect(names('if [ -f x ]; then cat x; else echo none; fi')).toEqual(['[', 'cat', 'echo'])
  })

  it('flags syntax the simulated shell does not run', () => {
    expect(analyzeCommand('while true; do date; done').unsupportedSyntax).toBe(true)
    expect(analyzeCommand('cat <<EOF').unsupportedSyntax).toBe(true)
    expect(analyzeCommand('(cd /tmp && ls)').unsupportedSyntax).toBe(true)
    expect(analyzeCommand('echo $((1 + 2))').unsupportedSyntax).toBe(true)
    expect(analyzeCommand('"$EDITOR" notes.txt').unsupportedSyntax).toBe(true)
    expect(analyzeCommand('grep x <<< "$v"').unsupportedSyntax).toBe(false)
  })
})

describe('canSimulate and runnableCommands', () => {
  it('accepts modelled programs, builtins and script paths', () => {
    expect(canSimulate('chmod u+x deploy.sh')).toBe(true)
    expect(canSimulate('cd /tmp && pwd')).toBe(true)
    expect(canSimulate('./deploy.sh')).toBe(true)
    expect(canSimulate('GREETING=hello')).toBe(true)
    expect(canSimulate('sudo systemctl status nginx')).toBe(true)
  })

  it('rejects stubs, unknown programs and blank lines', () => {
    expect(canSimulate('tar -czf a.tgz dir')).toBe(false)
    expect(canSimulate('ssh ana@host')).toBe(false)
    expect(canSimulate('ls | tac')).toBe(false)
    expect(canSimulate('sudo top')).toBe(false)
    // the simulated xargs understands -0 only
    expect(canSimulate('find . -name "*.tmp" | xargs rm')).toBe(true)
    expect(canSimulate('find . -print0 | xargs -0 rm')).toBe(true)
    expect(canSimulate("printf 'a\\nb\\n' | xargs -n 1 echo")).toBe(false)
    expect(canSimulate('   ')).toBe(false)
  })

  it('gives the commands of a runnable block, null otherwise', () => {
    expect(runnableCommands('$ chmod -v 644 notes.txt\nmode of ...')).toEqual(['chmod -v 644 notes.txt'])
    expect(runnableCommands('$ tar -xf a.tar\n$ ls')).toBeNull()
    expect(runnableCommands('just output', 'text')).toBeNull()
    expect(runnableCommands(Array.from({ length: MAX_QUEUED + 1 }, () => '$ ls').join('\n'))).toBeNull()
  })
})

describe('the ?cmd= hand-off', () => {
  it('round-trips commands through the URL', () => {
    const href = playgroundHref(['chmod u+x deploy.sh', 'ls -l "my file"'], 'chmod')
    const url = new URL(href, 'https://example.test')
    expect(url.pathname).toBe('/playground')
    expect(parseQueuedCommands(url.searchParams)).toEqual(['chmod u+x deploy.sh', 'ls -l "my file"'])
    expect(parseFrom(url.searchParams)).toBe('chmod')
    expect(playgroundHref([])).toBe('/playground')
  })

  it('accepts several cmd parameters, prompts and blank lines, and caps the queue', () => {
    const p = new URLSearchParams()
    p.append('cmd', '$ pwd\n\n# comment\nls')
    p.append('cmd', 'whoami')
    expect(parseQueuedCommands(p)).toEqual(['pwd', 'ls', 'whoami'])
    const many = new URLSearchParams({ cmd: Array.from({ length: 40 }, (_, i) => `echo ${i}`).join('\n') })
    expect(parseQueuedCommands(many)).toHaveLength(MAX_QUEUED)
    const long = new URLSearchParams({ cmd: `echo ${'x'.repeat(2000)}` })
    expect(parseQueuedCommands(long)[0]?.length).toBe(500)
  })

  it('only trusts command-like page names', () => {
    expect(parseFrom(new URLSearchParams('from=apt-get'))).toBe('apt-get')
    expect(parseFrom(new URLSearchParams('from=<script>'))).toBeNull()
    expect(parseFrom(new URLSearchParams(''))).toBeNull()
  })
})
