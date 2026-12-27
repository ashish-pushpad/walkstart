export const placeInclude = {
  contributor: { select: { id: true, name: true, avatar: true, city: true } },
  _count: { select: { likes: true, saves: true } },
};
