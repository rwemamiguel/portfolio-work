// A small markdown renderer for blog posts: # headings, - lists, 1. lists, > quotes,
// ``` code blocks, **bold**, `code` and [links](https://...).
// Everything is rendered as React elements (never raw HTML), so post content cannot inject scripts.

function inline(text) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g);
  return parts.map(function (part, index) {
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={index} className="font-semibold text-whitish">{part.slice(2, -2)}</strong>;
    if (part.startsWith('`') && part.endsWith('`')) return <code key={index} className="rounded-md border border-acid/20 bg-acid/[0.07] px-1.5 py-0.5 font-mono text-[0.85em] text-acid">{part.slice(1, -1)}</code>;
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) {
      const safe = /^(https?:\/\/|\/|#|mailto:)/.test(link[2]);
      if (safe) {
        const external = /^https?:\/\//i.test(link[2]);
        return (
          <a
            key={index}
            href={link[2]}
            target={external ? '_blank' : undefined}
            rel={external ? 'noopener noreferrer' : undefined}
            className="font-medium text-acid underline decoration-acid/40 underline-offset-4 transition-colors hover:text-white"
          >
            {link[1]}
          </a>
        );
      }
    }
    return part;
  });
}

export default function Markdown({ text }) {
  const lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (line.trim() === '') { i++; continue; }

    if (line.startsWith('```')) {
      const code = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('```')) { code.push(lines[i]); i++; }
      i++;
      blocks.push(
        <pre key={blocks.length} className="my-6 overflow-x-auto rounded-2xl border border-secondgrey/80 bg-white/[0.03] p-5 font-mono text-xs leading-6 text-whitish shadow-[inset_0_1px_2px_rgba(36,50,71,0.04)]">
          <code>{code.join('\n')}</code>
        </pre>
      );
      continue;
    }

    const heading = line.match(/^(#{1,3})\s+(.*)$/);
    if (heading) {
      const level = heading[1].length;
      const Heading = 'h' + level;
      const size = level === 1 ? 'text-3xl' : level === 2 ? 'text-2xl' : 'text-xl';
      blocks.push(
        <Heading key={blocks.length} className={'mb-4 mt-10 font-display font-semibold tracking-tight text-whitish ' + size}>
          {inline(heading[2])}
        </Heading>
      );
      i++;
      continue;
    }

    if (/^\s*[-*]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*[-*]\s+/, '')); i++; }
      blocks.push(
        <ul key={blocks.length} className="my-5 list-disc space-y-2 pl-6 text-lightgrey marker:text-acid">
          {items.map(function (item, n) { return <li key={n}>{inline(item)}</li>; })}
        </ul>
      );
      continue;
    }

    if (/^\s*\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*\d+\.\s+/, '')); i++; }
      blocks.push(
        <ol key={blocks.length} className="my-5 list-decimal space-y-2 pl-6 text-lightgrey marker:text-acid">
          {items.map(function (item, n) { return <li key={n}>{inline(item)}</li>; })}
        </ol>
      );
      continue;
    }

    if (line.startsWith('> ')) {
      const quote = [];
      while (i < lines.length && lines[i].startsWith('> ')) { quote.push(lines[i].slice(2)); i++; }
      blocks.push(
        <blockquote key={blocks.length} className="my-6 rounded-r-2xl border-l-2 border-acid bg-acid/[0.04] py-3 pl-5 pr-4 italic text-lightgrey">
          {inline(quote.join(' '))}
        </blockquote>
      );
      continue;
    }

    // Paragraph: keep reading until a blank line
    const paragraph = [];
    while (i < lines.length && lines[i].trim() !== '' && !lines[i].startsWith('```') && !/^(#{1,3}\s|\s*[-*]\s|\s*\d+\.\s|> )/.test(lines[i])) {
      paragraph.push(lines[i]);
      i++;
    }
    blocks.push(<p key={blocks.length} className="my-5 leading-8 text-lightgrey">{inline(paragraph.join(' '))}</p>);
  }

  return <div>{blocks}</div>;
}
