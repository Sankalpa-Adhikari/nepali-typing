/**
 * The item at a position that must exist. Use it where the surrounding code makes sure of that;
 * where an item can really be missing, use `list[i]` and handle `undefined`.
 */
export function at<T>(list: ArrayLike<T>, index: number): T {
  if (!(index in Object(list))) throw new RangeError(`No item ${index} in a list of ${list.length}`)
  return list[index] as T
}

export const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)
