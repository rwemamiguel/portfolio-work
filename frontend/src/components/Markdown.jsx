// A small markdown renderer for blog posts: # headings, - lists, 1. lists, > quotes,
// ``` code blocks, **bold**, `code` and [links](https://...).
// Everything is rendered as React elements (never raw HTML), so post content cannot inject scripts.

function inline(text) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g);
  return parts.map(function (part, index) {
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={index} className="font-semibold text-whitish">{part.slice(2, -2)}</strong>;
    if (part.startsWith('`') && part.endsWith('`')) return <code key={index} className="bg-surface-1 px-1.5 py-0.5 font-mono text-[0.85em] text-orange-yellow">{part.slice(1, -1)}</code>;
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) {
      const safe = /^(https?:\/\/|\/|#|mailto:)/.test(link[2]);
      if (safe) return <a key={index} href={link[2]} className="text-orange underline underline-offset-4 hover:text-orange-yellow">{link[1]}</a>;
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
      blocks.push(<pre key={blocks.length} className="my-6 overflow-x-auto border border-secondgrey bg-surface-1 p-4 font-mono text-xs leading-6 text-lightgrey"><code>{code.join('\n')}</code></pre>);
      continue;
    }

    const heading = line.match(/^(#{1,3})\s+(.*)$/);
    if (heading) {
      const level = heading[1].length;
      const size = level === 1 ? 'text-3xl' : level === 2 ? 'text-2xl' : 'text-xl';
      blocks.push(<h2 key={blocks.length} className={'mt-10 mb-4 font-display font-semibold text-whitish ' + size}>{inline(heading[2])}</h2>);
      i++;
      continue;
    }

    if (/^\s*[-*]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*[-*]\s+/, '')); i++; }
      blocks.push(<ul key={blocks.length} className="my-5 list-disc space-y-2 pl-6 text-lightgrey marker:text-orange">{items.map(function (item, n) { return <li key={n}>{inline(item)}</li>; })}</ul>);
      continue;
    }

    if (/^\s*\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*\d+\.\s+/, '')); i++; }
      blocks.push(<ol key={blocks.length} className="my-5 list-decimal space-y-2 pl-6 text-lightgrey marker:text-orange">{items.map(function (item, n) { return <li key={n}>{inline(item)}</li>; })}</ol>);
      continue;
    }

    if (line.startsWith('> ')) {
      const quote = [];
      while (i < lines.length && lines[i].startsWith('> ')) { quote.push(lines[i].slice(2)); i++; }
      blocks.push(<blockquote key={blocks.length} className="my-6 border-l-2 border-orange pl-5 italic text-lightgrey">{inline(quote.join(' '))}</blockquote>);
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
