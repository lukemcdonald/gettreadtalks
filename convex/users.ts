import { mutations, queries } from './model/users';

export const {
  getCurrentUser,
  isSpeakerFavorited,
  isTalkFavorited,
  isTalkFinished,
  listUserFavorites,
  listUserFinishedTalks,
} = queries;

export const {
  deleteUser,
  favoriteSpeaker,
  favoriteTalk,
  finishTalk,
  unfavoriteClip,
  unfavoriteSpeaker,
  unfavoriteTalk,
  unfinishTalk,
  updateUserProfile,
} = mutations;
