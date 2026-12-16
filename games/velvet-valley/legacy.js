// Use the original save slots, including partial profiles written by earlier releases.
export function savedStory(raw, chapters) {
  try {
    const value = JSON.parse(raw);
    if (
      Number.isInteger(value?.stage) &&
      value.stage >= 0 &&
      value.stage <= chapters &&
      Number.isFinite(value.cash)
    )
      return { stage: value.stage, cash: value.cash };
  } catch {}
  return null;
}

export function savedProfile(raw) {
  const profile = { name: 'Eli Mercer', skin: '#ae8064', jacket: '#65402b', pants: '#344c60', hair: '#29201c' };
  try {
    const data = JSON.parse(raw);
    if (typeof data?.name === 'string' && data.name.trim()) profile.name = data.name.trim().slice(0, 24);
    for (const field of ['skin', 'jacket', 'pants', 'hair']) {
      if (typeof data?.[field] === 'string' && /^#[0-9a-f]{6}$/i.test(data[field])) profile[field] = data[field];
    }
  } catch {}
  return profile;
}
