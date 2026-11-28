const isBullet = line => /^[-•]\s+/.test(line);
const getOrderedItem = line => line.match(/^(\d+\.|[a-zA-Z]\))\s+(.*)$/);
const getLabeledLine = line => line.match(/^([A-Za-z][A-Za-z /&-]*):\s+(.+)$/);
const isSubheading = line => line.length <= 60 && line.endsWith(':');

const parseContent = content => {
  const lines = content.split('\n').map(line => line.trim());
  const blocks = [];
  let index = 0;

  while (index < lines.length) {
    if (!lines[index]) {
      index += 1;
      continue;
    }

    if (isBullet(lines[index])) {
      const items = [];
      while (index < lines.length && isBullet(lines[index])) {
        items.push(lines[index].replace(/^[-•]\s+/, ''));
        index += 1;
      }
      blocks.push({ type: 'bullets', items });
      continue;
    }

    if (getOrderedItem(lines[index])) {
      const items = [];
      while (index < lines.length) {
        const match = getOrderedItem(lines[index]);
        if (!match) break;
        items.push({ marker: match[1], text: match[2] });
        index += 1;
      }
      blocks.push({ type: 'numbered', items });
      continue;
    }

    const labeledLine = getLabeledLine(lines[index]);
    if (labeledLine) {
      blocks.push({ type: 'labeled', label: `${labeledLine[1]}:`, text: labeledLine[2] });
      index += 1;
      continue;
    }

    if (isSubheading(lines[index])) {
      blocks.push({ type: 'subheading', text: lines[index].slice(0, -1) });
      index += 1;
      continue;
    }

    blocks.push({ type: 'paragraph', text: lines[index] });
    index += 1;
  }

  return blocks;
};

const PolicyContent = ({ content, color = 'var(--color-ink)' }) => (
  <div
    className="space-y-3 break-words text-sm leading-relaxed sm:text-base"
    style={{ color, overflowWrap: 'anywhere' }}
  >
    {parseContent(content).map((block, index) => {
      if (block.type === 'subheading') {
        return (
          <h3 key={index} className="pt-1 font-semibold leading-snug">
            {block.text}
          </h3>
        );
      }

      if (block.type === 'labeled') {
        return (
          <p key={index}>
            <span className="font-semibold">{block.label}</span> {block.text}
          </p>
        );
      }

      if (block.type === 'bullets') {
        return (
          <ul key={index} className="space-y-2 pl-1">
            {block.items.map((item, itemIndex) => (
              <li key={itemIndex} className="flex items-start gap-2.5">
                <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        );
      }

      if (block.type === 'numbered') {
        return (
          <div key={index} className="space-y-2 pl-1">
            {block.items.map((item, itemIndex) => (
              <div key={itemIndex} className="flex items-start gap-2.5">
                <span className="min-w-6 shrink-0 font-semibold" style={{ color: 'var(--color-brand-600)' }}>
                  {item.marker}
                </span>
                <span>{item.text}</span>
              </div>
            ))}
          </div>
        );
      }

      return <p key={index}>{block.text}</p>;
    })}
  </div>
);

export default PolicyContent;
