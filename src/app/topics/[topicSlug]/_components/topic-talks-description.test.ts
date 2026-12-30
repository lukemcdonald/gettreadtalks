import { formatTopicDescription } from './topic-talks-description';

describe('formatTopicDescription', () => {
  it('uses the stored description when set', () => {
    expect(formatTopicDescription('Talks on grace.', 4, 'Grace')).toBe(
      'Talks on grace.'
    );
  });

  it('counts the talks when the description is empty', () => {
    expect(formatTopicDescription('', 2)).toBe(
      'Elevate your spiritual heartbeat with these 2 Christ centered talks.'
    );
  });

  it('gives no number for a topic without talks', () => {
    expect(formatTopicDescription(undefined, 0, 'Grace')).toBe(
      'Elevate your spiritual heartbeat with Christ centered talks on Grace.'
    );
  });

  it('names the topic and a single talk when the description is missing', () => {
    expect(formatTopicDescription(undefined, 1, 'Grace')).toBe(
      'Elevate your spiritual heartbeat with this Christ centered talk on Grace.'
    );
  });
});
