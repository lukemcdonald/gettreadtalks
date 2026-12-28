import type { ReactNode } from 'react';

import { GridList } from './grid-list';
import { SectionHeading } from './section-heading';

interface AlphabeticalGroup {
  items: ReactNode[];
  letter: string;
  range: string;
}

interface AlphabeticalGridProps {
  groups: AlphabeticalGroup[];
}

export function AlphabeticalGrid({ groups }: AlphabeticalGridProps) {
  return (
    <div className="space-y-6 md:space-y-12">
      {groups.map((group) => (
        <section className="space-y-3 md:space-y-6" key={group.letter}>
          <SectionHeading heading={group.letter} meta={group.range} />
          <GridList columns={{ lg: 3, sm: 2 }}>{group.items}</GridList>
        </section>
      ))}
    </div>
  );
}
