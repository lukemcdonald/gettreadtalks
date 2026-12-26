'use cache: private';

import { cacheLife, cacheTag } from 'next/cache';

import { api } from '@/convex/_generated/api';
import { fetchAuthQuery } from '@/services/auth/server';

const paginationOpts = {
  cursor: null,
  numItems: 1000,
};

export async function loadCollectionOptions() {
  cacheLife('hours');
  cacheTag('form-options');

  const result = await fetchAuthQuery(api.collections.listAllCollections, {
    paginationOpts,
    status: 'all',
  });

  return result.page.map(({ collection }) => ({
    _id: collection._id,
    slug: collection.slug,
    title: collection.title,
  }));
}

export async function loadSpeakerOptions() {
  cacheLife('hours');
  cacheTag('form-options');

  const result = await fetchAuthQuery(api.speakers.listAllSpeakers, {
    paginationOpts,
    status: 'all',
  });

  return result.page.map(({ speaker }) => ({
    _id: speaker._id,
    firstName: speaker.firstName,
    lastName: speaker.lastName,
    role: speaker.role,
    slug: speaker.slug,
  }));
}

export async function loadTalkOptions() {
  cacheLife('hours');
  cacheTag('form-options');

  const result = await fetchAuthQuery(api.talks.listAllTalks, {
    paginationOpts,
    status: 'all',
  });

  return result.page.map((talk) => ({
    _id: talk._id,
    title: talk.title,
  }));
}

export async function loadTopicOptions() {
  cacheLife('hours');
  cacheTag('form-options');

  const result = await fetchAuthQuery(api.topics.listAllTopics, {
    paginationOpts,
  });

  return result.page.map(({ topic }) => ({
    _id: topic._id,
    slug: topic.slug,
    title: topic.title,
  }));
}
