// Editorial heading: small label, serif title, and an optional OUTLINED second word.
// Use `outline` only for short words at large sizes (outline text is hard to read when small).
export default function SectionHeading({ eyebrow, title, outline, as: Tag = 'h2', align = 'left' }) {
  return (
    <div className={`section-heading section-heading--${align}`}>
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <Tag className="section-heading__title">
        {title}
        {outline && <> <span className="text-outline">{outline}</span></>}
      </Tag>
    </div>
  );
}