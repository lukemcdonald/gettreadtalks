import { mutations, queries } from './model/users';

export const {
  getCurrentUser,
  isClipFavorited,
  isSpeakerFavorited,
  isTalkFavorited,
  isTalkFinished,
  listUserFavorites,
  listUserFinishedTalks,
} = queries;

export const {
  deleteUser,
  favoriteClip,
  favoriteSpeaker,
  favoriteTalk,
  finishTalk,
  unfavoriteClip,
  unfavoriteSpeaker,
  unfavoriteTalk,
  unfinishTalk,
  updateUserProfile,
} = mutations;
