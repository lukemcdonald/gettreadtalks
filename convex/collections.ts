import { mutations, queries } from './model/collections';

export const {
  getCollection,
  getCollectionBySlug,
  listAllCollections,
  listCollectionSlugs,
  listCollections,
} = queries;

export const { createCollection, destroyCollection, updateCollection } =
  mutations;
