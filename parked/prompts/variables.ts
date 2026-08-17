/**
 * Finds the {{fill in the blank}} slots in a prompt and swaps them for values.
 * Plain functions, no React, so the logic stays easy to follow.
 */

const SLOT = /\{\{([^}]+)\}\}/g;

/** Pulls out the slot names, in order, without repeats. */
export function findSlots(body: string): string[] {
  const found: string[] = [];
  for (const match of body.matchAll(SLOT)) {
    const name = match[1].trim();
    if (name && !found.includes(name)) found.push(name);
  }
  return found;
}

/** Replaces each slot with its value. Unfilled slots are left visible. */
export function fillSlots(body: string, values: Record<string, string>): string {
  return body.replace(SLOT, (whole, rawName: string) => {
    const name = rawName.trim();
    const value = values[name];
    return value && value.trim() ? value : whole;
  });
}

/** True when every slot has something in it. */
export function isComplete(body: string, values: Record<string, string>): boolean {
  return findSlots(body).every((name) => Boolean(values[name]?.trim()));
}

/** A few to start with, so the tool isn't an empty box on day one. */
export const STARTER_PROMPTS = [
  {
    title: 'Review a change',
    body:
      'Review the change I just made to {{file or feature}}.\n\n' +
      'Focus on {{what to focus on}}. Point out anything that would break, ' +
      'and say plainly if something is a bad idea. I have no coding background, ' +
      'so explain problems in plain language rather than jargon.',
    tags: ['claude', 'code'],
  },
  {
    title: 'Explain this to me',
    body:
      'Explain {{thing}} to me in plain language.\n\n' +
      'Assume I have no background in it. Use a concrete example. ' +
      'Tell me what it is actually for before you tell me how it works, ' +
      'and flag anything I am likely to get wrong on the first try.',
    tags: ['learning'],
  },
  {
    title: 'Draft a post',
    body:
      'Write a short post for {{platform}} about {{topic}}.\n\n' +
      'Tone: {{tone}}. Keep it under {{length}}. ' +
      'No hashtags unless I ask. Give me three different openings so I can pick.',
    tags: ['writing', 'social'],
  },
];
