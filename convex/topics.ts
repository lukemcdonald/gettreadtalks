import { mutations, queries } from './model/topics';

export const {
  getTopic,
  getTopicBySlug,
  listAllTopics,
  listTopicSlugs,
  listTopicsWithCount,
  listTopicsWithTalks,
} = queries;

export const { createTopic, destroyTopic, updateTopic } = mutations;
