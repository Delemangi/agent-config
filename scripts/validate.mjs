#!/usr/bin/env node

// Validates the configuration files tracked in this repository: parses every
// JSON, JSONC, TOML and YAML file, syntax-checks the JavaScript, checks text
// hygiene against .editorconfig, resolves relative Markdown links and scans for
// credential-shaped strings.

import { execFile } from 'node:child_process'
import { readFile, readdir, stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

import { parse as parseJsonc, printParseErrorCode } from 'jsonc-parser'
import { parse as parseToml } from 'smol-toml'
import { parseAllDocuments } from 'yaml'

const run = promisify(execFile)

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

// Not worth validating: VCS metadata, dependencies and lint caches.
const SKIP_DIRS = new Set(['.git', '.ruff_cache', 'node_modules'])

// Rewritten by external tools, so it does not follow the repository's text
// conventions. It is still parsed and scanned.
const GENERATED = new Set(['home/.agents/.skill-lock.json'])

const SECRET_PATTERNS = [
  { name: 'GitHub token', re: /\b(?:gh[prous]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{30,})\b/ },
  { name: 'OpenAI/Anthropic key', re: /\bsk-[A-Za-z0-9_-]{20,}\b/ },
  { name: 'AWS access key', re: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: 'Slack token', re: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/ },
  { name: 'Google API key', re: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { name: 'private key', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
]

const errors = []

function fail(file, message) {
  errors.push({ file, message })
}

function relative(absolute) {
  return path.relative(root, absolute).split(path.sep).join('/')
}

function locate(text, offset) {
  const before = text.slice(0, offset)
  const line = before.split('\n').length
  const column = offset - before.lastIndexOf('\n')
  return `${line}:${column}`
}

async function walk(directory) {
  const files = []
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.isDirectory() && SKIP_DIRS.has(entry.name)) continue
    const absolute = path.join(directory, entry.name)
    if (entry.isDirectory()) files.push(...(await walk(absolute)))
    else if (entry.isFile()) files.push(absolute)
  }
  return files
}

function checkJson(file, text) {
  try {
    JSON.parse(text)
  } catch (error) {
    const match = /position (\d+)/.exec(error.message)
    const where = match ? ` at ${locate(text, Number(match[1]))}` : ''
    fail(file, `invalid JSON${where}: ${error.message}`)
  }
}

function checkJsonc(file, text) {
  const found = []
  parseJsonc(text, found, { allowTrailingComma: true })
  for (const error of found) {
    fail(file, `invalid JSONC at ${locate(text, error.offset)}: ${printParseErrorCode(error.error)}`)
  }
}

function firstLine(message) {
  return String(message).split('\n')[0].trim()
}

function checkToml(file, text) {
  try {
    parseToml(text)
  } catch (error) {
    const where = error.line ? ` at ${error.line}:${error.column}` : ''
    fail(file, `invalid TOML${where}: ${firstLine(error.message)}`)
  }
}

async function checkJavaScript(absolute, file) {
  try {
    await run(process.execPath, ['--check', absolute])
  } catch (error) {
    const detail = String(error.stderr || error.message).split('\n').slice(0, 6).join(' ').trim()
    fail(file, `invalid JavaScript: ${detail}`)
  }
}

function checkYaml(file, text) {
  for (const document of parseAllDocuments(text)) {
    for (const error of document.errors) {
      const where = error.linePos?.[0]
      fail(file, `invalid YAML${where ? ` at ${where.line}:${where.col}` : ''}: ${firstLine(error.message)}`)
    }
  }
}

// Git treats a NUL byte near the start of a file as a binary marker. The text
// rules do not apply to those files, and scanning them for prose or tokens just
// produces noise.
function isBinary(buffer) {
  return buffer.subarray(0, 8000).includes(0)
}

function checkText(file, text, name, buffer) {
  if (GENERATED.has(file)) return
  if (buffer.subarray(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf]))) {
    fail(file, 'starts with a byte order mark')
  }
  if (text.includes('\r\n')) fail(file, 'uses CRLF line endings, expected LF')
  if (!text.endsWith('\n')) fail(file, 'is missing a final newline')
  if (name.endsWith('.md')) return
  const trailing = text
    .split('\n')
    .flatMap((line, index) => (/\s+$/.test(line) ? [index + 1] : []))
  if (trailing.length > 0) {
    fail(file, `has trailing whitespace on line${trailing.length > 1 ? 's' : ''} ${trailing.join(', ')}`)
  }
}

function decode(value) {
  try {
    return decodeURI(value)
  } catch {
    return value
  }
}

async function checkLinks(file, text) {
  const pattern = /\[[^\]]*\]\(\s*(<[^>]+>|[^)\s]+)(?:\s+["'][^"']*["'])?\s*\)/g
  const directory = path.dirname(path.join(root, file))
  for (const match of text.matchAll(pattern)) {
    const target = match[1].replace(/^<|>$/g, '')
    if (/^(?:[a-z][a-z0-9+.-]*:|#)/i.test(target)) continue
    const clean = decode(target.split('#')[0])
    if (!clean) continue
    // GitHub resolves a leading slash against the repository root, not the filesystem root.
    const resolved = clean.startsWith('/') ? path.join(root, clean) : path.resolve(directory, clean)
    try {
      await stat(resolved)
    } catch {
      fail(file, `links to a missing path: ${target}`)
    }
  }
}

function checkSecrets(file, text) {
  const lines = text.split('\n')
  for (const [index, line] of lines.entries()) {
    for (const { name, re } of SECRET_PATTERNS) {
      if (re.test(line)) fail(file, `looks like a ${name} on line ${index + 1}`)
    }
  }
}

const files = (await walk(root)).sort()
const counters = { json: 0, jsonc: 0, toml: 0, javascript: 0, markdown: 0, yaml: 0 }

for (const absolute of files) {
  const file = relative(absolute)
  const name = path.basename(file)
  const extension = path.extname(file)
  const buffer = await readFile(absolute)
  const text = buffer.toString('utf8')

  if (extension === '.json') {
    checkJson(file, text)
    counters.json += 1
  } else if (extension === '.jsonc') {
    checkJsonc(file, text)
    counters.jsonc += 1
  } else if (extension === '.toml') {
    checkToml(file, text)
    counters.toml += 1
  } else if (extension === '.mjs' || extension === '.js') {
    await checkJavaScript(absolute, file)
    counters.javascript += 1
  } else if (extension === '.md') {
    await checkLinks(file, text)
    counters.markdown += 1
  } else if (extension === '.yaml' || extension === '.yml') {
    checkYaml(file, text)
    counters.yaml += 1
  }

  if (!isBinary(buffer)) {
    checkText(file, text, name, buffer)
    checkSecrets(file, text)
  }
}

const summary = [
  `${counters.json} JSON`,
  `${counters.jsonc} JSONC`,
  `${counters.toml} TOML`,
  `${counters.javascript} JavaScript`,
  `${counters.markdown} Markdown`,
  `${counters.yaml} YAML`,
]

if (errors.length === 0) {
  console.log(`Validated ${files.length} files: ${summary.join(', ')}.`)
  process.exit(0)
}

for (const { file, message } of errors) console.error(`${file}: ${message}`)
console.error(`\n${errors.length} problem${errors.length === 1 ? '' : 's'} found in ${files.length} files.`)
process.exit(1)
