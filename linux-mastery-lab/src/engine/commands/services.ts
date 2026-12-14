// Service programs and their tools: nginx -t, sshd -t, ssh-keygen, ldd, openssl.
import { register, type Ctx } from './ctx'
import { msg, res, tryRes } from './common'
import { nginxTest, sshdTest } from '../systemd'
import { b64From, hashHex, simNote, basename, dirname } from '../util'
import { ROOT } from '../vfs'

function nginx(c: Ctx): number {
  const args = c.argv.slice(1)
  if (args.includes('-v') || args.includes('-V')) {
    c.err('nginx version: nginx/1.18.0 (Ubuntu)\n')
    return 0
  }
  if (args.includes('-t') || args.includes('-T')) {
    if (c.cred.uid !== 0) {
      c.err(simNote('as a normal user nginx -t also fails to open its log and pid files; run it with sudo'))
      return 1
    }
    const errs = nginxTest(c.m)
    const quiet = args.includes('-q')
    if (errs) {
      c.err(errs.join('\n') + '\nnginx: configuration file /etc/nginx/nginx.conf test failed\n')
      return 1
    }
    if (!quiet)
      c.err(
        'nginx: the configuration file /etc/nginx/nginx.conf syntax is ok\nnginx: configuration file /etc/nginx/nginx.conf test is successful\n',
      )
    return 0
  }
  c.err(simNote('start nginx through systemd: sudo systemctl start nginx'))
  return 1
}

function sshd(c: Ctx): number {
  const args = c.argv.slice(1)
  if (args.includes('-t')) {
    if (c.cred.uid !== 0) {
      c.err(simNote('sshd -t needs root to read the host keys; run it with sudo'))
      return 1
    }
    const errs = sshdTest(c.m)
    if (errs) {
      c.err(errs.join('\n') + '\n')
      return 255
    }
    return 0
  }
  c.err(simNote('start the SSH server through systemd: sudo systemctl start ssh'))
  return 1
}

/** OpenSSH "drunken bishop" randomart for a fingerprint. */
export function randomart(bytes: number[], title: string, hash = 'SHA256'): string {
  const W = 17
  const H = 9
  const field = Array.from({ length: W }, () => Array<number>(H).fill(0))
  let x = 8
  let y = 4
  const SYMS = ' .o+=*BOX@%&#/^'
  for (const b of bytes) {
    let v = b
    for (let i = 0; i < 4; i++) {
      x += v & 1 ? 1 : -1
      y += v & 2 ? 1 : -1
      x = Math.max(0, Math.min(W - 1, x))
      y = Math.max(0, Math.min(H - 1, y))
      ;(field[x] as number[])[y] = ((field[x] as number[])[y] ?? 0) + 1
      v >>= 2
    }
  }
  const head = `[${title}]`
  const left = Math.floor((W - head.length) / 2)
  let out = `+${'-'.repeat(left)}${head}${'-'.repeat(W - left - head.length)}+\n`
  for (let row = 0; row < H; row++) {
    let line = '|'
    for (let col = 0; col < W; col++) {
      if (col === 8 && row === 4) line += 'S'
      else if (col === x && row === y) line += 'E'
      else line += SYMS[Math.min((field[col] as number[])[row] ?? 0, SYMS.length - 1)]
    }
    out += line + '|\n'
  }
  const foot = `[${hash}]`
  const fl = Math.floor((W - foot.length) / 2)
  out += `+${'-'.repeat(fl)}${foot}${'-'.repeat(W - fl - foot.length)}+\n`
  return out
}

export function fingerprint(pub: string): { text: string; bytes: number[] } {
  const hex = hashHex(`fp:${pub.trim().split(/\s+/).slice(0, 2).join(' ')}`, 64)
  const bytes: number[] = []
  for (let i = 0; i < 64; i += 2) bytes.push(parseInt(hex.slice(i, i + 2), 16))
  return { text: `SHA256:${b64From(`fp64:${hex}`, 43)}`, bytes }
}

function sshKeygen(c: Ctx): number {
  const args = c.argv.slice(1)
  const vfs = c.m.vfs
  const home = c.env.HOME ?? c.sh.home
  const val = (flag: string) => {
    const i = args.indexOf(flag)
    return i >= 0 ? args[i + 1] : undefined
  }
  // -R host: remove a host from known_hosts
  const removeHost = val('-R')
  if (removeHost !== undefined) {
    const file = val('-f') ?? `${home}/.ssh/known_hosts`
    let text: string
    let id: number
    try {
      id = res(c, file)
      const n = vfs.get(id)
      if (!vfs.can(c.cred, n, 4)) throw new Error('Permission denied')
      text = vfs.readContent(n)
    } catch (e) {
      c.err(`do_known_hosts: hostkeys_foreach failed for ${file}: ${msg(e)}\n`)
      return 255
    }
    const lines = text.split('\n')
    const keep: string[] = []
    const found: number[] = []
    lines.forEach((l, i) => {
      const hosts = l.trim().startsWith('#') ? [] : (l.split(/\s+/)[0] ?? '').split(',')
      const match = hosts.some((h) => h === removeHost || h === `[${removeHost}]:22`)
      if (match) found.push(i + 1)
      else keep.push(l)
    })
    if (!found.length) {
      c.err(simNote(`no entry for ${removeHost} in ${file}; nothing was changed`))
      return 0
    }
    for (const ln of found) c.out(`# Host ${removeHost} found: line ${ln}\n`)
    try {
      const old = c.m.openWrite(c.sh.cwdId, `${file}.old`, c.cred, c.sh.umask, false)
      vfs.setContent(vfs.get(old), text, c.cred)
      vfs.get(old).mode = vfs.get(id).mode
      vfs.setContent(vfs.get(id), keep.join('\n'), c.cred)
    } catch (e) {
      c.err(`ssh-keygen: ${file}: ${msg(e)}\n`)
      return 255
    }
    c.out(`${file} updated.\nOriginal contents retained as ${file}.old\n`)
    return 0
  }
  // -l -f file: show a fingerprint
  if (args.includes('-l') || args.includes('-lf')) {
    const file = val('-f') ?? val('-lf')
    if (!file) {
      c.err(simNote('give the key file with -f'))
      return 1
    }
    try {
      const text = vfs.readContent(vfs.get(res(c, file)))
      const pub = text.startsWith('ssh-')
        ? text
        : vfs.tryResolve(`${file}.pub`, c.sh.cwdId, c.cred) !== null
          ? vfs.readContent(vfs.get(res(c, `${file}.pub`)))
          : text
      const parts = pub.trim().split(/\s+/)
      c.out(`256 ${fingerprint(pub).text} ${parts.slice(2).join(' ') || 'no comment'} (ED25519)\n`)
      return 0
    } catch (e) {
      c.err(`ssh-keygen: ${file}: ${msg(e)}\n`)
      return 255
    }
  }
  const type = val('-t') ?? 'rsa'
  if (type !== 'ed25519') {
    c.err(simNote(`only ed25519 keys are modelled (ssh-keygen -t ed25519); ${type} is not`))
    return 1
  }
  const user = c.m.uname(c.cred.uid)
  const comment = val('-C') ?? `${user}@${c.m.s.hostname}`
  let file = val('-f')
  const pass = val('-N')
  let out = 'Generating public/private ed25519 key pair.\n'
  if (file === undefined) {
    file = `${home}/.ssh/id_ed25519`
    out += `Enter file in which to save the key (${file}): \n`
  }
  const sshDir = dirname(file.startsWith('/') ? file : `${c.sh.cwd}/${file}`)
  if (!file.includes('/') || tryRes(c, dirname(file)) === null) {
    const dir = file.includes('/') ? dirname(file) : '.'
    if (tryRes(c, dir) === null && basename(sshDir) === '.ssh') {
      try {
        const { dir: pd, name } = vfs.resolveParent(dir, c.sh.cwdId, c.cred)
        if (!vfs.can(c.cred, vfs.get(pd), 3)) throw new Error('Permission denied')
        vfs.createIn(pd, name, 'dir', 0o700, c.cred)
        out += `Created directory '${sshDir}'.\n`
      } catch (e) {
        c.out(out)
        c.err(`mkdir ${sshDir}: ${msg(e)}\n`)
        return 1
      }
    }
  }
  if (tryRes(c, file) !== null) {
    c.out(out + `${file} already exists.\nOverwrite (y/n)? \n`)
    c.err(simNote('the simulator answers "n": remove the old key first if you really want a new one'))
    return 1
  }
  if (pass === undefined)
    out += 'Enter passphrase (empty for no passphrase): \nEnter same passphrase again: \n'
  const seed = `${file}:${c.m.nextSeq()}`
  // the character after "AAAAI" carries two bits of the length field, so it is always A to P
  const lead = 'ABCDEFGHIJKLMNOP'[parseInt(hashHex(`lead:${seed}`, 2), 16) % 16]
  const pubKey = `ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAI${lead}${b64From(`pub:${seed}`, 42)} ${comment}\n`
  const body = b64From(`priv:${seed}`, 70 * 5)
  const priv = `-----BEGIN OPENSSH PRIVATE KEY-----\n${body.match(/.{1,70}/g)?.join('\n')}\n-----END OPENSSH PRIVATE KEY-----\n`
  try {
    const pid = c.m.openWrite(c.sh.cwdId, file, c.cred, 0o077, false)
    vfs.setContent(vfs.get(pid), priv, c.cred)
    vfs.get(pid).mode = 0o600
    const qid = c.m.openWrite(c.sh.cwdId, `${file}.pub`, c.cred, 0o022, false)
    vfs.setContent(vfs.get(qid), pubKey, c.cred)
    vfs.get(qid).mode = 0o644
  } catch (e) {
    c.out(out)
    c.err(`Saving key "${file}" failed: ${msg(e)}\n`)
    return 1
  }
  const fp = fingerprint(pubKey)
  out += `Your identification has been saved in ${file}\nYour public key has been saved in ${file}.pub\nThe key fingerprint is:\n${fp.text} ${comment}\nThe key's randomart image is:\n${randomart(fp.bytes, 'ED25519 256')}`
  c.out(out)
  if (pass === undefined) c.err(simNote('the passphrase prompts were answered with Enter (no passphrase)'))
  return 0
}

function ldd(c: Ctx): number {
  const files = c.argv.slice(1).filter((a) => !a.startsWith('-'))
  if (!files.length) {
    c.err("ldd: missing file arguments\nTry `ldd --help' for more information.\n")
    return 1
  }
  let status = 0
  for (const f of files) {
    let text: string
    try {
      const n = c.m.vfs.get(res(c, f))
      if (!c.m.vfs.can(c.cred, n, 4)) throw new Error('Permission denied')
      text = c.m.vfs.readContent(n)
    } catch (e) {
      c.err(`ldd: ${f}: ${msg(e)}\n`)
      status = 1
      continue
    }
    if (files.length > 1) c.out(`${f}:\n`)
    if (!text.startsWith('\x7fELF') || text.includes('linkage=static')) {
      c.out('\tnot a dynamic executable\n')
      status = 1
      continue
    }
    const libs = (/^libs=(.*)$/m.exec(text)?.[1] ?? 'libc.so.6').split(',').filter(Boolean)
    const addr = (s: string) => `0x00007f${hashHex(`${f}:${s}`, 10)}`
    let out = `\tlinux-vdso.so.1 (0x00007ffd${hashHex(`${f}:vdso`, 8)})\n`
    for (const l of libs) out += `\t${l} => /lib/x86_64-linux-gnu/${l} (${addr(l)})\n`
    out += `\t/lib64/ld-linux-x86-64.so.2 (${addr('ld')})\n`
    c.out(out)
  }
  return status
}

function openssl(c: Ctx): number {
  const verb = c.argv[1]
  if (verb === 'version') {
    const fips = c.m.s.sysctl.get('crypto.fips_enabled') === '1'
    c.out(`OpenSSL 3.0.2 15 Mar 2022 (Library: OpenSSL 3.0.2 15 Mar 2022)\n`)
    void fips
    return 0
  }
  c.err(simNote(`openssl ${verb ?? ''} is not modelled; \`openssl version\` is`))
  return 1
}

function labBinary(c: Ctx): number {
  c.err(simNote(`${c.argv[0]} is the application under review; it is not run in this lab`))
  return 1
}

register('nginx', nginx, '/usr/sbin')
register('sshd', sshd, '/usr/sbin')
register('ssh-keygen', sshKeygen)
register('ldd', ldd)
register('openssl', openssl)
register('labbinary', labBinary, '/opt/none')
void ROOT
