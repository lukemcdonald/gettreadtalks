/** Long-form text with one paragraph per line. */
export function ProseParagraphs({ text }: { text: string }) {
  return (
    <div className="text-foreground max-w-prose space-y-5 text-base leading-7">
      {text
        .split(/\n+/u)
        .filter(Boolean)
        .map((paragraph, index) => (
          <p key={`${index}:${paragraph}`}>{paragraph}</p>
        ))}
    </div>
  );
}
