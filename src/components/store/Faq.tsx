export default function Faq({ items }: { items: { question: string; answer: string }[] }) {
    return (
        <div className="s-faq">
            {items.map((item) => (
                <details key={item.question}>
                    <summary>{item.question}</summary>
                    <div>{item.answer}</div>
                </details>
            ))}
        </div>
    );
}
