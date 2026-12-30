import { pluralize } from '@/utils/pluralize';

/** The stored description, or a sentence with the talk count and, when given, the title. */
export function formatTopicDescription(
  description: string | undefined,
  totalTalks: number,
  title?: string
) {
  if (description) {
    return description;
  }

  const subject = title ? ` on ${title}` : '';

  if (totalTalks === 0) {
    return `Elevate your spiritual heartbeat with Christ centered talks${subject}.`;
  }

  const count = totalTalks === 1 ? 'this' : `these ${totalTalks}`;

  return `Elevate your spiritual heartbeat with ${count} Christ centered ${pluralize(totalTalks, 'talk', 'talks')}${subject}.`;
}
