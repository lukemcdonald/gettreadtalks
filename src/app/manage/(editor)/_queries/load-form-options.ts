'use cache: private';

import { cacheLife, cacheTag } from 'next/cache';

import { api } from '@/convex/_generated/api';
import { fetchAuthQuery } from '@/services/auth/server';

/**
 * Fetches form options for admin forms (collections, speakers, talks, topics).
 * Cached per-user since fetchAuthQuery reads cookies.
 */
export async function loadFormOptions() {
  cacheLife('hours');
  cacheTag('form-options');

  const paginationOpts = {
    cursor: null,
    numItems: 1000,
  };

  const [collectionsResult, speakersResult, talksResult, topicsResult] =
    await Promise.all([
      fetchAuthQuery(api.collections.listAllCollections, {
        paginationOpts,
        status: 'all',
      }),
      fetchAuthQuery(api.speakers.listAllSpeakers, {
        paginationOpts,
        status: 'all',
      }),
      fetchAuthQuery(api.talks.listAllTalks, { paginationOpts, status: 'all' }),
      fetchAuthQuery(api.topics.listAllTopics, { paginationOpts }),
    ]);

  return {
    collections: collectionsResult.page.map((item) => ({
      _id: item.collection._id,
      slug: item.collection.slug,
      title: item.collection.title,
    })),
    speakers: speakersResult.page.map(({ speaker }) => ({
      _id: speaker._id,
      firstName: speaker.firstName,
      lastName: speaker.lastName,
      role: speaker.role,
      slug: speaker.slug,
    })),
    talks: talksResult.page.map((item) => ({
      _id: item._id,
      title: item.title,
    })),
    topics: topicsResult.page.map((item) => ({
      _id: item.topic._id,
      slug: item.topic.slug,
      title: item.topic.title,
    })),
  };
}
