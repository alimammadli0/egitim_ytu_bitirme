import type { AnswerMeta } from '../utils/chatDatabase';

const SOURCES = {
  yok: 'YÖK Atlas · MCP',
  campus: 'Kampüs/Yurt · RAG',
  web: 'Web',
} as const;

const TOOLS: Record<string, string> = {
  search_programs: 'program arama',
  get_program: 'program ayrıntısı',
  compare_years: 'yıl karşılaştırma',
  departments_for_career: 'meslek → bölüm',
  search_campus: 'kampüs/yurt metinlerinde arama',
  web_search: 'web araması',
};

const isWebLink = (url: string) => /^https?:\/\//.test(url);

// Shows where an answer came from and which agents and tools produced it.
// Message bubbles are light in both themes, so the colours do not depend on the theme.
export default function AnswerDetails({ meta }: { meta: AnswerMeta }) {
  const { sources, steps } = meta;
  if (!sources.length && !steps.length) return null;

  const kinds = [...new Set(sources.map(source => source.kind))];
  const links = sources.filter(source => source.kind === 'web' && source.url && isWebLink(source.url));

  return (
    <div className="mt-4 pt-3 border-t border-gray-300 text-xs space-y-2">
      {kinds.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {kinds.map(kind => (
            <span key={kind} className="px-2 py-1 rounded-full border font-medium bg-blue-50 border-blue-200 text-blue-700">{SOURCES[kind]}</span>
          ))}
        </div>
      )}

      {links.length > 0 && (
        <ul className="space-y-1">
          {links.map(link => (
            <li key={link.url} className="truncate">
              <a
                href={link.url!}
                target="_blank"
                rel="noopener noreferrer"
                title={link.url!}
                className="underline underline-offset-2 text-blue-700"
              >
                {link.title || link.url}
              </a>
            </li>
          ))}
        </ul>
      )}

      {steps.length > 0 && (
        <details className="text-gray-600">
          <summary className="cursor-pointer select-none">Bu yanıt nasıl hazırlandı?</summary>
          <ol className="mt-2 space-y-1 list-decimal list-inside">
            {steps.map((step, index) => (
              <li key={index}>
                <span className="font-medium">{SOURCES[step.agent]}</span>
                {' '}ajanı, {step.seconds.toLocaleString('tr-TR')} sn
                {step.tools.length > 0 && <> ({[...new Set(step.tools)].map(tool => TOOLS[tool] ?? tool).join(', ')})</>}
                {!step.ok && <span className="text-red-500"> — ulaşılamadı</span>}
              </li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}
