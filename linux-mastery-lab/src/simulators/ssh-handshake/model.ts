// The SSH handshake as an ordered list of events. The stages and their order follow Lesson 7.2
// (three phases: connect and agree, secure the channel and verify the server, authenticate the
// user) and its two sequence diagrams. The four failures and their exact messages come from
// Case Study 4 ("SSH will not let me in"); each one stops at the stage the case study names.

export type Lane = 'client' | 'server'

export type StageId = 'tcp' | 'version' | 'algorithms' | 'kex' | 'hostkey' | 'encrypt' | 'auth' | 'channel'
export type Phase = 1 | 2 | 3

export interface Stage {
  id: StageId
  phase: Phase
  title: string
  short: string
}

export const PHASE_TITLE: Record<Phase, string> = {
  1: 'Connect and agree',
  2: 'Secure the channel and verify the server',
  3: 'Authenticate the user',
}

export const STAGES: Stage[] = [
  { id: 'tcp', phase: 1, title: 'TCP connection to port 22', short: 'TCP :22' },
  { id: 'version', phase: 1, title: 'Version exchange', short: 'Version' },
  { id: 'algorithms', phase: 1, title: 'Algorithm negotiation', short: 'Algorithms' },
  { id: 'kex', phase: 2, title: 'Key exchange (Diffie-Hellman)', short: 'Key exchange' },
  { id: 'hostkey', phase: 2, title: 'Host key check against known_hosts', short: 'Host key' },
  { id: 'encrypt', phase: 2, title: 'Session keys: encryption on', short: 'Encrypted' },
  { id: 'auth', phase: 3, title: 'User authentication with a public key', short: 'User auth' },
  { id: 'channel', phase: 3, title: 'Encrypted session channel', short: 'Session' },
]
export const STAGE_ORDER: StageId[] = STAGES.map((s) => s.id)
export const stageById = new Map(STAGES.map((s) => [s.id, s]))

/** What can travel over the network in a message. */
export type Wire =
  | 'syn'
  | 'syn-ack'
  | 'ack'
  | 'rst'
  | 'version'
  | 'algorithms'
  | 'client-dh-public'
  | 'server-dh-public'
  | 'host-public-key'
  | 'host-signature'
  | 'newkeys'
  | 'username'
  | 'user-public-key'
  | 'pk-ok'
  | 'user-signature'
  | 'auth-success'
  | 'auth-failure'
  | 'channel-open'

/** What stays on one machine. None of these ever appears in a message. */
export type Secret =
  | 'client-dh-private'
  | 'server-dh-private'
  | 'shared-secret'
  | 'session-keys'
  | 'host-private-key'
  | 'user-private-key'

export const WIRE_LABEL: Record<Wire, string> = {
  syn: 'TCP SYN',
  'syn-ack': 'TCP SYN-ACK',
  ack: 'TCP ACK',
  rst: 'TCP RST (reset)',
  version: 'Protocol version line',
  algorithms: 'Supported algorithm lists',
  'client-dh-public': 'Client public Diffie-Hellman value',
  'server-dh-public': 'Server public Diffie-Hellman value',
  'host-public-key': 'Server host public key',
  'host-signature': 'Signature over the exchange (by the host key)',
  newkeys: '"New keys" signal',
  username: 'User name (ubuntu)',
  'user-public-key': 'Your public key',
  'pk-ok': '"Key acceptable, prove it" reply',
  'user-signature': 'Your signature over the session ID',
  'auth-success': 'Authentication success',
  'auth-failure': 'Authentication failure + methods that can continue',
  'channel-open': 'Channel request (pseudo-terminal, shell)',
}

export const SECRET_LABEL: Record<Secret, string> = {
  'client-dh-private': 'Client private Diffie-Hellman value',
  'server-dh-private': 'Server private Diffie-Hellman value',
  'shared-secret': 'Shared secret',
  'session-keys': 'Symmetric session keys',
  'host-private-key': 'Server host private key',
  'user-private-key': 'Your private key (~/.ssh/id_ed25519 or mykey.pem)',
}

export type EventKind = 'send' | 'drop' | 'local' | 'both' | 'prompt' | 'fail' | 'done'

export interface TermLine {
  kind: 'cmd' | 'err' | 'note'
  text: string
}

export interface HandshakeEvent {
  stage: StageId
  kind: EventKind
  /** For send and drop: the sender. For local and prompt: the machine doing the work. */
  lane?: Lane
  label: string
  detail: string
  carries: Wire[]
  /** Secrets used on this step. They stay on the machine that holds them. */
  uses: Secret[]
  /** True once the session keys are in use: the payload is encrypted and integrity-protected. */
  encrypted: boolean
  /** Lines this step adds to the client's terminal */
  term?: TermLine[]
}

export const HOST = '203.0.113.10'
export const USER = 'ubuntu'
export const COMMAND = `ssh -i mykey.pem ${USER}@${HOST}`

export type FailureId = 'timeout' | 'refused' | 'publickey' | 'hostkey'
export type ScenarioId = 'known-host' | 'first-connection' | FailureId

export interface Failure {
  id: FailureId
  /** Attempt number in Case Study 4 */
  attempt: 1 | 2 | 3 | 4
  /** The exact message from the case study's table */
  message: string
  stage: StageId
  /** Case Study 4, question 5: where it breaks and which layer */
  whereItBreaks: string
  layer: string
  meaning: string
  checks: string[]
  fix: string
  narration: string
}

export const FAILURES: Failure[] = [
  {
    id: 'timeout',
    attempt: 1,
    message: `ssh: connect to host ${HOST} port 22: Connection timed out`,
    stage: 'tcp',
    whereItBreaks: 'Packets dropped before reaching the host',
    layer: 'Network, firewall, security group',
    meaning:
      'Your packets never got a reply: they were dropped or the host is unreachable. The server was not even asked.',
    checks: [
      'Cloud security group or network ACL: is inbound TCP port 22 allowed from your IP? This is the most common cause.',
      'Instance state and address: is it running, is the public IP correct, does it have a public address and a route (internet gateway)?',
      'Host firewall on the instance (ufw, nftables), if you have another way in.',
      'Your own network blocking outbound port 22 (a corporate firewall).',
    ],
    fix: 'Allow inbound TCP port 22 from your IP in the security group. In the case study this is the fix that leads to attempt 2.',
    narration:
      'A timeout means no reply, so something is dropping packets, most often the cloud security group not allowing port 22 from my address.',
  },
  {
    id: 'refused',
    attempt: 2,
    message: `ssh: connect to host ${HOST} port 22: Connection refused`,
    stage: 'tcp',
    whereItBreaks: 'Host reached, nothing listening',
    layer: 'Service (sshd down, wrong port)',
    meaning:
      'The packet reached the host, and the host answered that nothing is listening on that port. The network path is fine; the problem is on the server.',
    checks: [
      'Use the cloud’s serial console or session manager, since you cannot log in.',
      'systemctl status ssh (on Ubuntu the service is called ssh) and journalctl -u ssh.',
      'sudo sshd -t to validate the configuration; ss -tlnp | grep sshd to see what listens.',
      'If cloud-init is still running, sshd may not be up yet: cloud-init status --wait.',
    ],
    fix: 'Get sshd listening on port 22: start it, fix sshd_config if sudo sshd -t reports an error, or wait for cloud-init to finish.',
    narration:
      'Refused means I reached the machine but nothing listens on 22, so I would check that sshd is running and its configuration is valid, using the console if I cannot log in.',
  },
  {
    id: 'publickey',
    attempt: 3,
    message: `${USER}@${HOST}: Permission denied (publickey).`,
    stage: 'auth',
    whereItBreaks: 'Server rejected your credentials',
    layer: 'Authentication',
    meaning: 'The connection and the host key are fine, but the server rejected your key.',
    checks: [
      'Run ssh -v and see which keys were offered.',
      'Right user? ubuntu on Ubuntu images, ec2-user on Amazon Linux. A wrong user name fails the same way.',
      'Right key? The instance may have been launched with a different key pair: pass the right one with -i.',
      'Private key permissions must be 600, or SSH refuses to use it.',
      'On the server: the public key in that user’s ~/.ssh/authorized_keys, ~/.ssh 700, authorized_keys 600, home not writable by others (StrictModes). cloud-init installed the key, so check /var/log/cloud-init.log if it failed.',
      'sshd_config: PubkeyAuthentication yes, AllowUsers not excluding you; journalctl -u ssh says why.',
    ],
    fix: 'Connect as the right user with the key pair the instance was launched with (ssh -i), private key at mode 600; on the server, fix authorized_keys and its permissions.',
    narration:
      'The server rejected my key, so I would run ssh -v and check the user name, the key file and its 600 permissions, then on the server that the public key is in authorized_keys with the right permissions.',
  },
  {
    id: 'hostkey',
    attempt: 4,
    message: 'WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED!',
    stage: 'hostkey',
    whereItBreaks: 'Server identity does not match',
    layer: 'Trust (host key)',
    meaning:
      'The host key presented now differs from the one in ~/.ssh/known_hosts for that address. Either the instance was rebuilt and its IP reused by a new machine with new host keys (common in clouds), or someone is intercepting the connection.',
    checks: [
      'Do not just delete the line.',
      'Compare the new fingerprint with one obtained another way: the cloud console’s serial output, or ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub on the server.',
      `If it is the expected new host, remove the old entry with ssh-keygen -R ${HOST}, reconnect and accept the new key.`,
    ],
    fix: `Verify the new fingerprint through another channel. Only if it is the expected host, run ssh-keygen -R ${HOST} and accept the new key.`,
    narration:
      'The host key changed, either because the server was rebuilt and the IP reused, or because of interception, so I verify the fingerprint through another channel before removing the old entry.',
  },
]
export const failureById = new Map(FAILURES.map((f) => [f.id, f]))

/** Case Study 4, question 5: the four errors in protocol order. */
export const PROTOCOL_ORDER: FailureId[] = ['timeout', 'refused', 'hostkey', 'publickey']

export interface Scenario {
  id: ScenarioId
  label: string
  blurb: string
}

export const SCENARIOS: Scenario[] = [
  {
    id: 'known-host',
    label: 'Host seen before',
    blurb: 'The server’s host key is already in known_hosts and matches, so the client continues silently.',
  },
  {
    id: 'first-connection',
    label: 'First connection',
    blurb:
      'The host key has never been seen: SSH shows its fingerprint and asks you to trust it (trust on first use).',
  },
  ...FAILURES.map((f) => ({ id: f.id, label: `Attempt ${f.attempt}`, blurb: f.message })),
]

export interface Trace {
  scenario: ScenarioId
  events: HandshakeEvent[]
  outcome: 'logged-in' | 'failed'
  /** Stage where the trace stops on a failure, otherwise null */
  stoppedAt: StageId | null
  /** Exact client error, otherwise null */
  error: string | null
}

// ---------------------------------------------------------------------------------------------
// Event builders, one group per stage

const send = (
  stage: StageId,
  lane: Lane,
  label: string,
  detail: string,
  carries: Wire[],
  extra: Partial<HandshakeEvent> = {},
): HandshakeEvent => ({
  stage,
  kind: 'send',
  lane,
  label,
  detail,
  carries,
  uses: [],
  encrypted: false,
  ...extra,
})

function tcpConnected(): HandshakeEvent[] {
  return [
    send(
      'tcp',
      'client',
      'SYN to port 22',
      'The client opens a TCP connection to the server on port 22. TCP starts with a three-way handshake: SYN, SYN-ACK, ACK (Lesson 7.1). The client uses a random high source port.',
      ['syn'],
      { term: [{ kind: 'cmd', text: COMMAND }] },
    ),
    send(
      'tcp',
      'server',
      'SYN-ACK',
      'sshd is listening on port 22, so the server answers. The host is reachable and something is listening.',
      ['syn-ack'],
    ),
    send(
      'tcp',
      'client',
      'ACK: connection established',
      'The TCP connection is open. Everything that follows travels over it.',
      ['ack'],
    ),
  ]
}

function versionExchange(): HandshakeEvent[] {
  return [
    send(
      'version',
      'client',
      'Hello: my protocol version',
      'Each side first sends one line naming the protocol version and its software. It starts with SSH-2.0- followed by the software name and version (for OpenSSH, SSH-2.0-OpenSSH_ and a version number). Nothing is encrypted yet.',
      ['version'],
    ),
    send(
      'version',
      'server',
      'Hello: my protocol version',
      'The server sends its own version line. Both now know they speak SSH version 2.',
      ['version'],
    ),
  ]
}

function algorithmNegotiation(): HandshakeEvent[] {
  return [
    send(
      'algorithms',
      'client',
      'The algorithms I support',
      'Lists, in order of preference, of key exchange, host key, cipher and integrity algorithms the client supports.',
      ['algorithms'],
    ),
    send('algorithms', 'server', 'The algorithms I support', 'The server sends its own lists.', [
      'algorithms',
    ]),
    {
      stage: 'algorithms',
      kind: 'both',
      label: 'Both agree on the best algorithms they have in common',
      detail:
        'For example (example choices): curve25519 elliptic-curve Diffie-Hellman for the key exchange, an ed25519 host key, and the ChaCha20-Poly1305 cipher, which also provides the integrity check.',
      carries: [],
      uses: [],
      encrypted: false,
    },
  ]
}

function keyExchange(): HandshakeEvent[] {
  return [
    send(
      'kex',
      'client',
      'My public Diffie-Hellman value',
      'The client makes a private value and keeps it. It sends only a public value derived from it. Today this is usually elliptic-curve Diffie-Hellman such as curve25519.',
      ['client-dh-public'],
      { uses: ['client-dh-private'] },
    ),
    send(
      'kex',
      'server',
      'My public value, my HOST PUBLIC KEY, and a signature over the exchange',
      'The server sends its own public value and its host public key, and signs the exchange with its host private key. That signature proves it is the real server. The host private key never leaves the server.',
      ['server-dh-public', 'host-public-key', 'host-signature'],
      { uses: ['server-dh-private', 'host-private-key'] },
    ),
    {
      stage: 'kex',
      kind: 'both',
      label: 'Each side computes the same shared secret',
      detail:
        'Each side combines its own private value with the other side’s public value, and both arrive at the same shared secret. It is never sent: an eavesdropper sees only the two public values and cannot compute it.',
      carries: [],
      uses: ['shared-secret', 'client-dh-private', 'server-dh-private'],
      encrypted: false,
    },
  ]
}

function hostKeyCheck(scenario: ScenarioId): HandshakeEvent[] {
  if (scenario === 'hostkey') {
    const f = failureById.get('hostkey')!
    return [
      {
        stage: 'hostkey',
        kind: 'fail',
        lane: 'client',
        label: 'Host key differs from the one in known_hosts: stop',
        detail: `The client looks up ${HOST} in ~/.ssh/known_hosts and finds a different key. ${f.meaning} SSH prints the warning with the new key’s fingerprint and refuses to connect.`,
        carries: [],
        uses: [],
        encrypted: false,
        term: [
          { kind: 'err', text: f.message },
          {
            kind: 'note',
            text: 'The warning goes on to show the new key’s fingerprint, and the client refuses to connect.',
          },
        ],
      },
    ]
  }
  if (scenario === 'first-connection') {
    return [
      {
        stage: 'hostkey',
        kind: 'prompt',
        lane: 'client',
        label: 'Never seen: show the fingerprint and ask whether to trust it',
        detail:
          'The client verifies the server’s signature with the host public key and looks the key up in ~/.ssh/known_hosts: it is not there. SSH shows the key’s fingerprint and asks whether to trust it. You answer yes, and the key is saved. This is trust on first use (TOFU): it is the moment you trust the server, so verify the fingerprint for important hosts. Answering no stops here.',
        carries: [],
        uses: [],
        encrypted: false,
        term: [
          {
            kind: 'note',
            text: 'SSH shows the server’s host key fingerprint and asks whether to continue connecting. You answer yes.',
          },
          { kind: 'note', text: 'The host key is saved in ~/.ssh/known_hosts.' },
        ],
      },
    ]
  }
  return [
    {
      stage: 'hostkey',
      kind: 'local',
      lane: 'client',
      label: 'Check the host key against ~/.ssh/known_hosts: it matches',
      detail:
        'The client verifies the server’s signature with the host public key and compares the key with the one recorded in ~/.ssh/known_hosts. Seen before and matches: the client continues silently.',
      carries: [],
      uses: [],
      encrypted: false,
    },
  ]
}

function encryptionOn(): HandshakeEvent[] {
  return [
    {
      stage: 'encrypt',
      kind: 'both',
      label: 'Both derive symmetric session keys from the shared secret',
      detail:
        'Asymmetric cryptography solved agreeing a secret and proving identity, but it is slow. From the shared secret both sides now derive symmetric keys for a fast cipher (for example ChaCha20-Poly1305 or AES-GCM).',
      carries: [],
      uses: ['shared-secret', 'session-keys'],
      encrypted: false,
    },
    send(
      'encrypt',
      'client',
      'New keys: from here on everything is encrypted',
      'Each side sends a short "new keys" message (the server sends the same). Every packet after it is encrypted and integrity-protected with the session keys.',
      ['newkeys'],
      { uses: ['session-keys'] },
    ),
  ]
}

function authentication(scenario: ScenarioId): HandshakeEvent[] {
  const enc = { encrypted: true }
  const offer = send(
    'auth',
    'client',
    `I want to log in as ${USER}. Here is my public key.`,
    'The encrypted channel exists, but the server does not yet know who you are. The client offers the public key of mykey.pem. Only the public half is sent.',
    ['username', 'user-public-key'],
    enc,
  )
  if (scenario === 'publickey') {
    const f = failureById.get('publickey')!
    return [
      offer,
      {
        stage: 'auth',
        kind: 'local',
        lane: 'server',
        label: `Is this key in ${USER}’s ~/.ssh/authorized_keys? No.`,
        detail:
          'The key offered is not listed for that user: the instance was launched with a different key pair, the user name is wrong, the key is missing from authorized_keys, or permissions make sshd ignore the file (StrictModes).',
        carries: [],
        uses: [],
        encrypted: true,
      },
      send(
        'auth',
        'server',
        'Not accepted. Methods that can continue: publickey',
        'The server refuses this key and lists the methods it would still accept. The client has no other key to offer, so it gives up. The word in brackets in the error is that list.',
        ['auth-failure'],
        enc,
      ),
      {
        stage: 'auth',
        kind: 'fail',
        label: 'The server rejected your key: stop',
        detail: f.meaning,
        carries: [],
        uses: [],
        encrypted: true,
        term: [{ kind: 'err', text: f.message }],
      },
    ]
  }
  return [
    offer,
    {
      stage: 'auth',
      kind: 'local',
      lane: 'server',
      label: `Is this key in ${USER}’s ~/.ssh/authorized_keys? Yes.`,
      detail: 'On a cloud instance, cloud-init put your public key there at first boot.',
      carries: [],
      uses: [],
      encrypted: true,
    },
    send(
      'auth',
      'server',
      'Yes: prove you own the matching private key',
      'The server challenges the client.',
      ['pk-ok'],
      enc,
    ),
    {
      stage: 'auth',
      kind: 'local',
      lane: 'client',
      label: 'Sign data that includes the session ID with the PRIVATE key',
      detail:
        'The private key is used here, on the client, and nowhere else. Because the signed data includes this session’s ID, a recorded signature is useless in any other session.',
      carries: [],
      uses: ['user-private-key'],
      encrypted: true,
    },
    send(
      'auth',
      'client',
      'Here is the signature',
      'Only the signature crosses the network. No password and no reusable secret is sent.',
      ['user-signature'],
      enc,
    ),
    {
      stage: 'auth',
      kind: 'local',
      lane: 'server',
      label: 'Verify the signature with the public key',
      detail:
        'The signature checks out with the public key on file, so the client must hold the matching private key.',
      carries: [],
      uses: [],
      encrypted: true,
    },
    send(
      'auth',
      'server',
      'Authenticated. Start the session',
      'You are logged in as ubuntu.',
      ['auth-success'],
      enc,
    ),
  ]
}

function sessionChannel(): HandshakeEvent[] {
  return [
    send(
      'channel',
      'client',
      'Open a session channel: pseudo-terminal and shell',
      'SSH multiplexes channels over the one encrypted connection: an interactive shell, a single command, file transfer (scp, sftp), port forwarding.',
      ['channel-open'],
      { encrypted: true },
    ),
    {
      stage: 'channel',
      kind: 'done',
      label: 'Session open: a shell on the server, inside the encrypted channel',
      detail:
        'The private key never left the client and the shared secret never crossed the network. Every keystroke now travels encrypted and integrity-protected.',
      carries: [],
      uses: [],
      encrypted: true,
      term: [
        {
          kind: 'note',
          text: 'Logged in. The server’s shell prompt appears; everything you type travels inside the encrypted channel.',
        },
      ],
    },
  ]
}

function connectionFailure(id: 'timeout' | 'refused'): HandshakeEvent[] {
  const f = failureById.get(id)!
  const fail: HandshakeEvent = {
    stage: 'tcp',
    kind: 'fail',
    label: id === 'timeout' ? 'No reply at all: give up' : 'Reached, but nobody home: stop',
    detail: f.meaning,
    carries: [],
    uses: [],
    encrypted: false,
    term: [{ kind: 'err', text: f.message }],
  }
  if (id === 'timeout') {
    return [
      {
        stage: 'tcp',
        kind: 'drop',
        lane: 'client',
        label: 'SYN to port 22: dropped',
        detail:
          'In this reproduction the cloud security group has no inbound rule for TCP port 22, so the packet is silently dropped before it reaches the instance. Nothing comes back.',
        carries: ['syn'],
        uses: [],
        encrypted: false,
        term: [{ kind: 'cmd', text: COMMAND }],
      },
      {
        stage: 'tcp',
        kind: 'drop',
        lane: 'client',
        label: 'SYN sent again: dropped again',
        detail:
          'TCP retransmits the SYN, waiting longer each time. Still no reply, so the client finally gives up.',
        carries: ['syn'],
        uses: [],
        encrypted: false,
      },
      fail,
    ]
  }
  return [
    send(
      'tcp',
      'client',
      'SYN to port 22',
      'Port 22 is now open in the security group, so the packet reaches the host.',
      ['syn'],
      { term: [{ kind: 'cmd', text: COMMAND }] },
    ),
    send(
      'tcp',
      'server',
      'RST: nothing is listening on port 22',
      'No process listens on port 22 (sshd is not running, crashed on a bad sshd_config, or listens on another port), so the host answers with a TCP reset.',
      ['rst'],
    ),
    fail,
  ]
}

/** The full event list for one scenario. */
export function buildTrace(scenario: ScenarioId): Trace {
  let events: HandshakeEvent[]
  if (scenario === 'timeout' || scenario === 'refused') {
    events = connectionFailure(scenario)
  } else {
    events = [
      ...tcpConnected(),
      ...versionExchange(),
      ...algorithmNegotiation(),
      ...keyExchange(),
      ...hostKeyCheck(scenario),
    ]
    if (scenario !== 'hostkey') {
      events.push(...encryptionOn(), ...authentication(scenario))
      if (scenario !== 'publickey') events.push(...sessionChannel())
    }
  }
  const last = events[events.length - 1]!
  const failed = last.kind === 'fail'
  return {
    scenario,
    events,
    outcome: failed ? 'failed' : 'logged-in',
    stoppedAt: failed ? last.stage : null,
    error: failed ? (failureById.get(scenario as FailureId)?.message ?? null) : null,
  }
}

/** Distinct stages in the order the trace visits them. */
export function stagesVisited(trace: Trace): StageId[] {
  const out: StageId[] = []
  for (const e of trace.events) if (out[out.length - 1] !== e.stage) out.push(e.stage)
  return out
}

export type StageStatus = 'done' | 'current' | 'failed' | 'pending' | 'skipped'

/** Status of every stage when the timeline is at event `index`. */
export function stageStatus(trace: Trace, index: number): Record<StageId, StageStatus> {
  const i = Math.max(0, Math.min(index, trace.events.length - 1))
  const cur = trace.events[i]!
  const curPos = STAGE_ORDER.indexOf(cur.stage)
  const out = {} as Record<StageId, StageStatus>
  STAGE_ORDER.forEach((id, pos) => {
    if (pos < curPos) out[id] = 'done'
    else if (pos === curPos)
      out[id] = cur.kind === 'fail' ? 'failed' : cur.kind === 'done' ? 'done' : 'current'
    else out[id] = trace.stoppedAt && i === trace.events.length - 1 ? 'skipped' : 'pending'
  })
  return out
}

/** Client terminal contents after event `index`. */
export function terminalAt(trace: Trace, index: number): TermLine[] {
  return trace.events.slice(0, index + 1).flatMap((e) => e.term ?? [])
}

/** Everything that crossed the network up to and including `index`. */
export function wireSoFar(trace: Trace, index: number): Wire[] {
  return [...new Set(trace.events.slice(0, index + 1).flatMap((e) => e.carries))]
}

/** True if any message in the trace carries something that must stay private. */
export function anySecretSent(trace: Trace): boolean {
  const secrets = Object.keys(SECRET_LABEL)
  return trace.events.some((e) => e.carries.some((w) => secrets.includes(w)))
}

/** Index of the first encrypted event, or -1 */
export function firstEncrypted(trace: Trace): number {
  return trace.events.findIndex((e) => e.encrypted)
}
