function sanitizeHtml(html: string): string {
    return html
        .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
        .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, '')
        .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, '')
        .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
}

const bold = (text: string) =>
    text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
        part.startsWith('**') && part.endsWith('**') && part.length > 4 ? <strong key={i}>{part.slice(2, -2)}</strong> : part
    );

const BULLET = /^([•\-*✓✅]|\d+[.)])\s+/;
const isBullet = (line: string) => BULLET.test(line);

/** The description from the admin panel: HTML, or plain text with simple lists and headings. */
export default function Description({ raw }: { raw?: string | null }) {
    const source = (raw || '').trim();
    if (!source) return null;
    if (/<(p|div|ul|ol|li|h[1-6]|strong|b|em|br)\b/i.test(source)) {
        return <div className="s-txt" dangerouslySetInnerHTML={{ __html: sanitizeHtml(source) }} />;
    }
    const blocks = source.replace(/\r\n?/g, '\n').split(/\n\s*\n/);
    return (
        <div className="s-txt">
            {blocks.map((block, b) => {
                const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
                if (!lines.length) return null;
                if (lines.length === 1 && (/^#{1,4}\s+/.test(lines[0]) || (lines[0].endsWith(':') && lines[0].length < 70))) {
                    return <h3 key={b}>{lines[0].replace(/^#{1,4}\s+/, '')}</h3>;
                }
                if (!lines.some(isBullet)) return <p key={b}>{bold(lines.join(' '))}</p>;
                // Text and bullets can be mixed in one block: keep their order.
                const parts: { list: boolean; lines: string[] }[] = [];
                for (const line of lines) {
                    const list = isBullet(line);
                    const last = parts[parts.length - 1];
                    if (last?.list === list && list) last.lines.push(line);
                    else parts.push({ list, lines: [line] });
                }
                return (
                    <div key={b}>
                        {parts.map((part, i) => part.list
                            ? <ul key={i}>{part.lines.map((l) => <li key={l}>{bold(l.replace(BULLET, ''))}</li>)}</ul>
                            : <p key={i}>{bold(part.lines[0])}</p>)}
                    </div>
                );
            })}
        </div>
    );
}
