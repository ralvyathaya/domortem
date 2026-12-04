import type { HtmlParser } from '../forensics/types.ts'

/** Browser-side HtmlParser for the forensics engine. */
export const browserParser: HtmlParser = {
  parse: (html: string) => new DOMParser().parseFromString(html, 'text/html'),
}
