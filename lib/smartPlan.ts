/**
 * Turns a spoken or typed plan into to-dos, without AI and fully offline.
 *
 *   "Today from 1 to 3 am I have to finish the AI project, then maths project 1,
 *    and tomorrow I'm going to do maths project 2"
 *   → today: "AI project", "Maths project 1" · tomorrow: "Maths project 2"
 *
 * It finds the day words (today, tonight, tomorrow, the day after tomorrow, weekdays,
 * next week), gives each part of the sentence to its day, then splits that part into
 * to-dos at commas, "and", "then"… and drops filler ("I have to", times, "three things").
 * Times are ignored: DOER plans days, not hours.
 */

export type PlannedTask = { day: string; text: string };

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

// Longest first, so "day after tomorrow" wins over "tomorrow".
const DAY_WORDS =
  /\b(?:the\s+)?day\s+after\s+tomorrow\b|\btomorrow(?:\s+(?:morning|afternoon|evening|night))?\b|\btmrw?\b|\btoday\b|\btonight\b|\bthis\s+(?:morning|afternoon|evening)\b|\bnext\s+week\b|\b(?:(?:on|this|next)\s+)?(?:sun|mon|tues|wednes|thurs|fri|satur)day\b/gi;

/** True when the text names a day ("today", "tomorrow", "on Friday"…). */
export const mentionsDay = (text: string) => new RegExp(DAY_WORDS.source, 'i').test(text);

// A clock time: "3", "3:30", "3pm", "3 p.m.", "3 o'clock".
const N = String.raw`\d{1,2}(?::\d{2})?`;
const AMPM = String.raw`(?:a\.?\s?m\.?|p\.?\s?m\.?|o'?clock)`;

/** Times and durations: "from 1 a.m. to 3 a.m.", "1pm-3pm", "at 5pm", "by 6", "for 2 hours", "in the evening". */
const TIME = new RegExp(
  [
    String.raw`\b(?:from|between)\s+${N}\s*${AMPM}?\s*(?:to|till|until|and|-|–)\s*${N}\s*${AMPM}?`,
    String.raw`\b${N}\s*${AMPM}\s*(?:to|till|until|-|–)\s*${N}\s*${AMPM}?`,
    String.raw`\b(?:at|by|around|till|until|before|after|from)\s+${N}\s*${AMPM}?`,
    String.raw`\b${N}\s*${AMPM}`,
    String.raw`\bfor\s+(?:an?|one|two|three|four|five|six|half\s+an|\d+(?:\.\d+)?)\s+(?:hours?|hrs?|minutes?|mins?)\b`,
    String.raw`\b(?:in\s+the\s+)?(?:morning|afternoon|evening|night)\b`,
    String.raw`\b(?:noon|midnight)\b`,
  ].map((p) => `(?:${p})(?![\\p{L}\\p{N}])`).join('|'),
  'giu',
);

/** Where one to-do ends and the next begins. */
const SPLIT =
  /\s*(?:(?:[,;:!?\n]|\.(?!\d))+|\band\s+then\b|\bthen\b|\bafter\s+that\b|\bafterwards\b|\balso\b|\bplus\b|\bfinally\b|\b(?:first|second|third|fourth|fifth|next|lastly)(?:ly)?\b|&|\band\b|\bbut\b)\s*/gi;

/** Filler at the start of a to-do: "I have to", "I'm going to do", "completing the"… */
const LEAD =
  /^(?:(?:so|okay|ok|um+|uh+|well|like|basically|yeah|by|on|in|i\s+think|maybe|probably|really|just|actually|need|want|plan|the|a|an|my|some|to|to-?do|todo|i|i'?m|i\s+am|i'?ll|i\s+will|i'?ve|i\s+have|i\s+had|have|has|got|gotta|gonna|going|wanna|should|must|can|could|would|need\s+to|want\s+to|plan\s+to|planning\s+to|trying\s+to|try\s+to|be|been|do|doing|does|did|complete|completing|completed|finish|finishing|get|getting|work\s+on|working\s+on|start|starting|continue|continuing|done|is|are|it|that|this|there|these|those|we|let'?s|let\s+me|me|for|with|of|up)\s+)+/i;

/** Filler at the end of a to-do: "as well", "too", "done"… */
const TAIL = /\s+(?:as\s+well|too|also|done|first|now|later|please|and|then|to|the|a|for|of|on|by)$/i;

/** Pieces that are only counting or chatter: "three works", "a few things", "that's it". */
const NOT_A_TASK =
  /^(?:(?:a\s+)?(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|few|couple(?:\s+of)?|some|many|lots\s+of|bunch\s+of)\s+)?(?:things?|tasks?|works?|jobs?|stuff|items?|to-?dos?)$|^(?:that'?s\s+it|that'?s\s+all|nothing|everything|it|that|this|so|yes|no|okay|ok|done|day|plan|my\s+plan|schedule)$/i;

/** Which day a day word means, as YYYY-MM-DD. */
function dayFor(word: string, todayDay: string): string {
  const w = word.toLowerCase().replace(/\s+/g, ' ').trim();
  if (/day after tomorrow/.test(w)) return addDays(todayDay, 2);
  if (/^tomorrow|^tmrw?$/.test(w)) return addDays(todayDay, 1);
  if (/next week/.test(w)) return addDays(todayDay, 7);
  const name = w.replace(/^(?:on|this|next)\s+/, '');
  const idx = WEEKDAYS.findIndex((d) => d.startsWith(name.slice(0, 3)));
  if (idx >= 0 && !/^(?:today|tonight|this (?:morning|afternoon|evening))$/.test(w)) {
    const now = new Date(`${todayDay}T12:00:00`).getDay();
    let ahead = (idx - now + 7) % 7;
    if (/^next /.test(w) && ahead === 0) ahead = 7;
    return addDays(todayDay, ahead);
  }
  return todayDay; // today, tonight, this morning…
}

function addDays(day: string, n: number) {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  const t = new Date(y, m - 1, d + n, 12);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
}

/** The to-dos in one part of the sentence. */
function tasksIn(part: string): string[] {
  const out: string[] = [];
  for (const raw of part.replace(TIME, ' ').split(SPLIT)) {
    let t = raw.replace(/\s+/g, ' ').trim();
    for (let i = 0; i < 4; i++) t = `${t} `.replace(LEAD, '').replace(TAIL, '').trim();
    t = t.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N})]+$/gu, '').trim();
    // "maths project 1 and 2" → "Maths project 1", "Maths project 2"
    const prev = out[out.length - 1];
    const stem = prev?.match(/^(.*?)\s*\d+(?:\.\d+)*[a-z]?$/i)?.[1];
    if (/^\d+(?:\.\d+)*[a-z]?$/i.test(t) && stem) {
      out.push(`${stem.trim()} ${t}`);
      continue;
    }
    if (!/\p{L}/u.test(t) || t.length < 2 || NOT_A_TASK.test(t)) continue;
    out.push(t.charAt(0).toUpperCase() + t.slice(1));
  }
  return out;
}

/** Words that number a piece of work: "chapter 2", "ex 7.3", "part 1"… */
const UNIT =
  'chapters?|ch|chap|units?|lessons?|exercises?|ex|parts?|sections?|topics?|pages?|pg|questions?|qs?|worksheets?|modules?|projects?|assignments?|lectures?|labs?|sets?|problems?|papers?|tests?|episodes?|videos?|levels?|rounds?|drafts?|slides?|notes';
const STARTS_WITH_UNIT = new RegExp(`^(?:the\\s+|next\\s+|then\\s+)?(?:${UNIT})\\b`, 'i');
const SUBJECT_BEFORE_UNIT = new RegExp(`^(.+?)\\s+(?:${UNIT})\\b`, 'i');

/** School subjects and common areas, to share a noun between them: "physics and chemistry homework". */
const SUBJECTS =
  /^(?:physics|chemistry|bio(?:logy)?|maths?|mathematics|english|hindi|sanskrit|french|spanish|german|history|geography|civics|economics|eco|accounts?|accountancy|business(?:\s+studies)?|commerce|computer(?:\s+science)?|cs|it|science|social(?:\s+science)?|sst|evs|psychology|sociology|political\s+science|pol\s+sci|statistics|stats|calculus|algebra|geometry|coding|programming|art|music|literature|grammar|reading|writing)$/i;
const STARTS_WITH_SUBJECT = new RegExp(`^(${SUBJECTS.source.slice(4, -2)})\\s+(.+)$`, 'i');

const lowerFirst = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
const upperFirst = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/**
 * Fills in what was left unsaid, the way a person would read it:
 *   "physics chapter 1 and chapter 2"      → "Physics chapter 2"
 *   "maths ex 7.2 and 7.3"                  → "Maths ex 7.3"   (handled while splitting)
 *   "physics and chemistry homework"        → "Physics homework", "Chemistry homework"
 *   "maths homework and physics"            → "Physics homework"
 * The subject carries over to later days too: "today physics chapter 1, tomorrow chapter 2".
 */
function addContext(list: PlannedTask[]): PlannedTask[] {
  const out = list.map((t) => ({ ...t }));
  let subject: string | null = null; // the last thing a numbered piece of work belonged to
  for (let i = 0; i < out.length; i++) {
    const t = out[i]!;
    const before = t.text.match(SUBJECT_BEFORE_UNIT)?.[1];
    if (before && !STARTS_WITH_UNIT.test(t.text)) {
      subject = before;
    } else if (STARTS_WITH_UNIT.test(t.text) && subject) {
      t.text = `${upperFirst(subject)} ${lowerFirst(t.text.replace(/^(?:the|next|then)\s+/i, ''))}`;
    }

    // A subject on its own shares the rest of its neighbour: "physics and chemistry homework".
    // Only a plain shared noun ("homework", "notes"), never a numbered piece of another subject,
    // and only between to-dos of the same day.
    if (SUBJECTS.test(t.text)) {
      const share = (n?: PlannedTask) => {
        const m = n && n.day === t.day ? n.text.match(STARTS_WITH_SUBJECT) : null;
        return m && !/\d/.test(m[2]!) && !STARTS_WITH_UNIT.test(m[2]!) ? m[2] : undefined;
      };
      const rest = share(out[i + 1]) ?? share(out[i - 1]);
      if (rest) t.text = `${upperFirst(t.text)} ${rest}`;
    }
  }
  return out;
}

/** Fillers alone, so we can tell an empty part ("I'm going to do") from a real one. */
const isEmpty = (s: string) => tasksIn(s).length === 0;

export function parsePlan(input: string, todayDay: string): PlannedTask[] {
  const text = input.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").trim();
  if (!text) return [];

  // Cut the text at every day word.
  const marks = [...text.matchAll(DAY_WORDS)].map((m) => ({
    at: m.index ?? 0,
    end: (m.index ?? 0) + m[0].length,
    day: dayFor(m[0], todayDay),
  }));
  const chunks: { day: string | null; text: string }[] = [];
  let pos = 0;
  let current: string | null = null;
  for (const m of marks) {
    chunks.push({ day: current, text: text.slice(pos, m.at) });
    current = m.day;
    pos = m.end;
  }
  chunks.push({ day: current, text: text.slice(pos) });

  // "AI project today and maths tomorrow": day words come after their to-dos.
  // "Today AI project, tomorrow maths": day words come before them.
  const trailing = marks.length > 0 && isEmpty(chunks[chunks.length - 1]!.text) && !isEmpty(chunks[0]!.text);

  const raw: PlannedTask[] = [];
  chunks.forEach((c, i) => {
    const day = trailing ? (chunks[i + 1]?.day ?? todayDay) : (c.day ?? todayDay);
    for (const t of tasksIn(c.text)) raw.push({ day, text: t });
  });

  const result: PlannedTask[] = [];
  const seen = new Set<string>();
  for (const t of addContext(raw)) {
    const key = `${t.day}|${t.text.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ day: t.day, text: t.text.slice(0, 200) });
  }
  return result;
}
