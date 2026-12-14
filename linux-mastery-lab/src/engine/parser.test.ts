import { describe, expect, it } from 'vitest'
import { Parser, ParseError, UnsupportedSyntax, tokenize } from './shell/parser'

const first = (src: string) => {
  const list = Parser.parse(src)
  const cmd = list[0]?.andOr.first.cmds[0]
  if (!cmd || cmd.t !== 'simple') throw new Error('not simple')
  return cmd
}

describe('tokenizer', () => {
  it('splits words and operators', () => {
    const kinds = tokenize('ls -l | grep x && echo ok; true || false &').map((t) =>
      t.k === 'word' ? t.raw : t.k === 'op' ? t.v : t.k,
    )
    expect(kinds).toEqual([
      'ls',
      '-l',
      '|',
      'grep',
      'x',
      '&&',
      'echo',
      'ok',
      ';',
      'true',
      '||',
      'false',
      '&',
      'eof',
    ])
  })

  it('keeps quotes, escapes and expansions as parts', () => {
    const w = first(`echo 'a b' "c $HOME" d\\ e \${X:-y} $(date) \`pwd\``).words
    expect(w[1]).toEqual([{ t: 'sq', v: 'a b' }])
    expect(w[2]).toEqual([
      {
        t: 'dq',
        parts: [
          { t: 'lit', v: 'c ' },
          { t: 'param', name: 'HOME' },
        ],
      },
    ])
    expect(w[3]).toEqual([
      { t: 'lit', v: 'd' },
      { t: 'esc', v: ' ' },
      { t: 'lit', v: 'e' },
    ])
    expect(w[4]?.[0]).toMatchObject({ t: 'param', name: 'X', op: ':-' })
    expect(w[5]).toEqual([{ t: 'cmd', src: 'date' }])
    expect(w[6]).toEqual([{ t: 'cmd', src: 'pwd' }])
  })

  it('recognises redirections with file descriptors', () => {
    const c = first('cmd > out 2>&1 < in >> log 2> err &> all')
    expect(c.redirs.map((r) => `${r.fd}${r.op}`)).toEqual(['1>', '2>&', '0<', '1>>', '2>', '1&>'])
  })

  it('treats # as a comment only at the start of a word', () => {
    expect(first('echo a#b # comment').words).toHaveLength(2)
  })
})

describe('parser', () => {
  it('parses assignments before the command', () => {
    const c = first('A=1 B="two words" env')
    expect(c.assigns.map((a) => a.name)).toEqual(['A', 'B'])
    expect(c.words).toHaveLength(1)
  })

  it('parses pipelines, and-or lists and background jobs', () => {
    const list = Parser.parse('a | b | c && d || e; f &')
    expect(list).toHaveLength(2)
    expect(list[0]?.andOr.first.cmds).toHaveLength(3)
    expect(list[0]?.andOr.rest.map((r) => r.op)).toEqual(['&&', '||'])
    expect(list[1]?.background).toBe(true)
  })

  it('parses if/elif/else/fi and for loops across lines', () => {
    const list = Parser.parse(
      'if [ -d x ]; then\n  echo a\nelif true; then echo b\nelse\n  echo c\nfi\nfor i in 1 2; do echo $i; done',
    )
    expect(list[0]?.andOr.first.cmds[0]?.t).toBe('if')
    expect(list[1]?.andOr.first.cmds[0]?.t).toBe('for')
  })

  it('reports bash syntax errors', () => {
    expect(() => Parser.parse('ls |')).toThrow(ParseError)
    expect(() => Parser.parse('| ls')).toThrow("syntax error near unexpected token `|'")
    expect(() => Parser.parse('echo >')).toThrow("syntax error near unexpected token `newline'")
    expect(() => Parser.parse("echo 'open")).toThrow("unexpected EOF while looking for matching `''")
    expect(() => Parser.parse('fi')).toThrow("syntax error near unexpected token `fi'")
  })

  it('marks valid but unmodelled syntax', () => {
    expect(() => Parser.parse('echo $((1+2))')).toThrow(UnsupportedSyntax)
    expect(() => Parser.parse('cat <<EOF')).toThrow(UnsupportedSyntax)
    expect(Parser.parse('while true; do :; done')[0]?.andOr.first.cmds[0]?.t).toBe('unsupported')
  })
})
