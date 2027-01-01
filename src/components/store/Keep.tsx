/** Text in which "CEnT-S" never breaks at its hyphen. */
export default function Keep({ children }: { children: string }) {
    return <>{children.split(/(CEnT-S)/).map((part, i) => (part === 'CEnT-S' ? <span key={i} style={{ whiteSpace: 'nowrap' }}>{part}</span> : part))}</>;
}
