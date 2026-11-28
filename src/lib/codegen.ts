import { PUBLIC_API_BASE } from './evren'

// "Kodu al": geçerli ayarlarla aynı isteği yapan örnek kod. Anahtar asla koda yazılmaz.

const STANDARD_OPENAI_FIELDS = new Set([
  'model',
  'messages',
  'max_tokens',
  'temperature',
  'top_p',
  'presence_penalty',
  'frequency_penalty',
  'seed',
  'stop',
  'response_format',
  'reasoning_effort',
  'stream',
  'stream_options',
])

function redactImages(body: Record<string, unknown>): Record<string, unknown> {
  return JSON.parse(
    JSON.stringify(body, (key, value: unknown) =>
      key === 'url' && typeof value === 'string' && value.startsWith('data:') ? '<base64-gorsel>' : value,
    ),
  ) as Record<string, unknown>
}

function plainBody(body: Record<string, unknown>): Record<string, unknown> {
  const { stream: _s, stream_options: _o, ...rest } = redactImages(body)
  return rest
}

export function curlSnippet(body: Record<string, unknown>): string {
  const json = JSON.stringify(plainBody(body), null, 2).replace(/'/g, `'\\''`)
  return [
    `curl ${PUBLIC_API_BASE}/chat/completions \\`,
    `  -H "Authorization: Bearer $EVREN_API_KEY" \\`,
    `  -H "Content-Type: application/json" \\`,
    `  -d '${json}'`,
  ].join('\n')
}

function pyLiteral(value: unknown, indent = 0): string {
  const pad = '    '.repeat(indent)
  const inner = '    '.repeat(indent + 1)
  if (value === null) return 'None'
  if (value === true) return 'True'
  if (value === false) return 'False'
  if (typeof value === 'number') return String(value)
  if (typeof value === 'string') return JSON.stringify(value)
  if (Array.isArray(value)) {
    if (!value.length) return '[]'
    return `[\n${value.map((v) => inner + pyLiteral(v, indent + 1)).join(',\n')},\n${pad}]`
  }
  const entries = Object.entries(value as Record<string, unknown>)
  if (!entries.length) return '{}'
  return `{\n${entries.map(([k, v]) => `${inner}${JSON.stringify(k)}: ${pyLiteral(v, indent + 1)}`).join(',\n')},\n${pad}}`
}

export function pythonSnippet(body: Record<string, unknown>): string {
  const plain = plainBody(body)
  const standard: string[] = []
  const extra: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(plain)) {
    if (STANDARD_OPENAI_FIELDS.has(k)) standard.push(`    ${k}=${pyLiteral(v, 1)},`)
    else extra[k] = v
  }
  if (Object.keys(extra).length) standard.push(`    extra_body=${pyLiteral(extra, 1)},`)
  return [
    'import os',
    'from openai import OpenAI',
    '',
    `client = OpenAI(base_url="${PUBLIC_API_BASE}", api_key=os.environ["EVREN_API_KEY"])`,
    '',
    'response = client.chat.completions.create(',
    ...standard,
    ')',
    'print(response.choices[0].message.content)',
  ].join('\n')
}

export function javascriptSnippet(body: Record<string, unknown>): string {
  const json = JSON.stringify(plainBody(body), null, 2)
    .split('\n')
    .map((line, i) => (i === 0 ? line : '  ' + line))
    .join('\n')
  return [
    `const response = await fetch("${PUBLIC_API_BASE}/chat/completions", {`,
    '  method: "POST",',
    '  headers: {',
    '    Authorization: `Bearer ${process.env.EVREN_API_KEY}`,',
    '    "Content-Type": "application/json",',
    '  },',
    `  body: JSON.stringify(${json}),`,
    '})',
    'const data = await response.json()',
    'console.log(data.choices[0].message.content)',
  ].join('\n')
}
