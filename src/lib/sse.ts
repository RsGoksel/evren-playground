// text/event-stream çözücü: parçalı gelen metinden "data:" olaylarını sırayla çıkarır.

export interface SSEParser {
  push(chunk: string): void
  flush(): void
}

function dataOf(rawEvent: string): string {
  return rawEvent
    .split('\n')
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.slice(5).replace(/^ /, ''))
    .join('\n')
}

export function createSSEParser(onData: (data: string) => void): SSEParser {
  let buffer = ''
  const drain = () => {
    let end = buffer.indexOf('\n\n')
    while (end !== -1) {
      const data = dataOf(buffer.slice(0, end))
      buffer = buffer.slice(end + 2)
      if (data) onData(data)
      end = buffer.indexOf('\n\n')
    }
  }
  return {
    push(chunk) {
      buffer = (buffer + chunk).replace(/\r\n?/g, '\n')
      drain()
    },
    flush() {
      buffer = buffer.replace(/\r\n?/g, '\n')
      drain()
      const data = dataOf(buffer)
      buffer = ''
      if (data) onData(data)
    },
  }
}
