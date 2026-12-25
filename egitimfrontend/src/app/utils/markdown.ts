// The model writes Markdown. The chat shows only bold text, so the other marks become plain text here.
export const tidyMarkdown = (text: string): string =>
  text
    .replace(/^#{1,6}\s+(.+)$/gm, (_, title: string) => `**${title.replace(/\*\*/g, '')}**`)
    .replace(/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/gm, '')
    .replace(/^([ \t]*)[*-][ \t]+/gm, '$1• ')
    .replace(/\n{3,}/g, '\n\n');

export const plainText = (text: string): string =>
  tidyMarkdown(text).replace(/\*\*(.*?)\*\*/g, '$1').replace(/\*(\(.*?\))\*/g, '$1');
