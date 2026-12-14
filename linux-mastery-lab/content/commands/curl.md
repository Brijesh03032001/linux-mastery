---
name: curl
category: Networking
summary: Transfer data to or from a URL, most often to make HTTP requests and download files.
synopsis: curl [options / URLs]
package: curl
level: beginner
related: ping, dig, ss, ip, ssh
lessons: networking-and-ssh/networking-basics
tags: http, https, download, api, troubleshooting
---

## In one sentence

`curl` makes a request to a URL and prints the response, which makes it the standard way to download
files, call web APIs and debug web servers from the command line.

## How to think about it

A web browser makes HTTP requests and **draws** the answer. `curl` makes the same requests and gives
you the answer **raw**: by default the response **body** goes to standard output, and progress or
errors go to standard error.

An HTTP exchange has two parts, and `curl` lets you see either:

| Part        | Contains                                                            | See it with                                    |
| ----------- | ------------------------------------------------------------------- | ---------------------------------------------- |
| **Headers** | Status code (`200`, `301`, `404`), content type, cookies, redirects | `-I` (headers only) or `-i` (headers and body) |
| **Body**    | The page, the file, the JSON                                        | The default output, or a file with `-o` / `-O` |

Two behaviours surprise newcomers: `curl` does **not** follow redirects unless you add `-L`, and it
treats an HTTP error such as 404 as a **successful** transfer (exit status 0) unless you add `-f`.

> **Key idea** For debugging, `curl -v URL` shows the whole conversation: DNS, TCP connection, TLS
> handshake, request headers sent and response headers received.

## Options you will actually use

| Option             | What it does                                                             |
| ------------------ | ------------------------------------------------------------------------ |
| `-o FILE` / `-O`   | Save the body to `FILE` / to a file named like the URL's last part       |
| `-L`               | Follow redirects                                                         |
| `-I`               | Fetch only the headers (a `HEAD` request)                                |
| `-v`               | Verbose: show the connection and all headers                             |
| `-s` / `-S`        | Silent (no progress bar) / but still show errors when combined with `-s` |
| `-f`               | Fail on HTTP errors: exit non-zero and print no error page               |
| `-H 'Name: value'` | Add a request header                                                     |
| `-d DATA`          | Send data in the request body (implies `POST`)                           |

## Examples

### Fetch a page

```bash
$ curl https://example.com
```

The HTML is printed in the terminal.

### Download a file, following redirects

```bash
$ curl -LO https://example.com/files/tool.tar.gz
```

`-O` keeps the remote name (`tool.tar.gz`); `-L` follows the redirect many download links use.

### Check only the status and headers

```bash
$ curl -I https://example.com
```

The first line is the protocol and status code, for example `HTTP/2 200`.

### Debug a connection problem

```bash
$ curl -v https://example.com -o /dev/null
```

Lines starting `*` describe the connection and TLS, `>` are headers sent, `<` are headers received.

### Call a JSON API

```bash
$ curl -s -H 'Content-Type: application/json' -d '{"name":"ana"}' https://api.example.com/users
```

`-d` makes this a `POST` request with the JSON as the body.

### Health check in a script

```bash
$ curl -fsS -o /dev/null -w '%{http_code}\n' --max-time 5 https://example.com/health
```

Prints only the status code; the exit status is non-zero on HTTP errors, connection failures, or after
5 seconds.

## Common mistakes

- **Empty output from a URL that works in the browser.** The server sent a redirect; add `-L`.
- **Scripts that "succeed" on a 404 or 500.** Without `-f`, `curl` exits 0 whenever it got any HTTP
  response. Use `-f` (or check `-w '%{http_code}'`).
- **Unquoted URLs with `&` or `?`.** The shell treats `&` as "run in background". Always quote URLs:
  `curl 'https://example.com/search?q=linux&page=2'`.
- **Using `-k` to "fix" certificate errors.** It turns off TLS verification and exposes you to
  interception. Fix the certificate or the system's CA store instead.
- **`curl URL | sudo bash` from untrusted sites.** It runs whatever the server sends, as root. Download,
  read, then run.

> **Try it** The [playground](/playground) has no network, so try `curl` on a real Linux machine: run
> `curl -I https://example.com`, then `curl -v https://example.com -o /dev/null`, and find the status
> code in both.

## Good to know

- `-X METHOD` sets the method explicitly (`-X DELETE`); with `-d` it is not needed for `POST`.
- `wget` is a related downloader that follows redirects and retries by default and can fetch whole
  sites recursively.
- `--resolve example.com:443:192.0.2.10` sends a request to a chosen IP address while keeping the host
  name, handy for testing a server before DNS points at it.
