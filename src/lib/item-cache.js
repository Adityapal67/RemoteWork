import { ITEM_CACHE_LIMIT } from './constants.js';

export function rememberItem(map, item, max = ITEM_CACHE_LIMIT) {
  if (!item?.id) return map;
  map.set(item.id, item);
  while (map.size > max) map.delete(map.keys().next().value);
  return map;
}
