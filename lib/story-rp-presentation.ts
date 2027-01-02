
export type RpPart = {
  kind: "narration" | "dialogue" | "rich" | "status" | "theater" | "options";
  content: string;
  speaker?: string;
  original?: string;
};

const escapeRx = (s: string) =>
  s.replace(/[.*+?^$\{\}()|[\]\\]/g, "\\$&");

const richMarkup =
  /<[^>]+>|\x60\x60\x60|\[[^\]]*\]\(|^\s*(?:#{1,6}\s|[-+]\s|\d+\.\s|\|)/m;

function detectSpeaker(before: string, names: string[]): string | undefined {
  const lastSentence = before.slice(-160).split(/[。！？；\n]/).pop() || "";
  const found = names.filter((name) => lastSentence.includes(name));
  return found.length === 1 &&
    /(?:说|问|答|喊|道|低语|轻声|开口|嘀咕|回应)[^。！？]{0,18}[：:]\s*$/.test(lastSentence.trim())
    ? found[0] : undefined;
}

export function splitRpParts(
  content: string,
  names: string[],
  singleName?: string,
  splitDialogue = true
): RpPart[] {
  const parts: RpPart[] = [];

  const add = (
    kind: RpPart["kind"],
    value: string,
    speaker?: string,
    original?: string
  ) => {
    if (value.trim()) {
      parts.push({ kind, content: value, speaker, original });
    }
  };

  const allNames = [...new Set(names.filter(Boolean))]
    .sort((a, b) => b.length - a.length);

  const explicit = allNames.length
    ? new RegExp(
        `^\\s*(?:【(${allNames.map(escapeRx).join("|")})】|(${allNames.map(escapeRx).join("|")}))[：:]\\s*(.+)$`
      )
    : null;

  const plain = (value: string) => {
    if (!splitDialogue || richMarkup.test(value)) {
      add(richMarkup.test(value) ? "rich" : "narration", value);
      return;
    }

    let narration = "";

    const flush = () => {
      add("narration", narration);
      narration = "";
    };

    for (const line of value.split("\n")) {
      const label = explicit?.exec(line);

      if (label) {
        flush();
        add("dialogue", label[3], label[1] || label[2]);
        continue;
      }

      if (/^\s*\*[^*]/.test(line)) {
        narration += line + "\n";
        continue;
      }

      let cursor = 0;

      for (const match of line.matchAll(
        /「([^」\n]+)」|⌈([^⌈⌋]+)⌋|“([^“”\n]+)”/g
      )) {
        const index = match.index!;
        const inner = match[1] ?? match[2] ?? match[3] ?? "";

        if (!inner.trim() || /^[…．.。・~～！!？?\s]+$/.test(inner)) {
          continue;
        }

        const before = line.slice(cursor, index);
        let speaker = singleName || detectSpeaker(before, allNames);
        let dialogue = match[0];

        if (match[2] != null) {
          const legacy = inner.match(/^([^：:\n]{1,32})[：:]\s*([\s\S]+)$/);

          if (legacy && allNames.includes(legacy[1].trim())) {
            speaker = legacy[1].trim();
            dialogue = `「${legacy[2]}」`;
          }
        }

        if (
          !speaker &&
          !/[:：]\s*$/.test(before) &&
          !(cursor === 0 && before.trim() === "")
        ) {
          continue;
        }

        narration += before;
        flush();
        add("dialogue", dialogue, speaker);
        cursor = index + match[0].length;
      }

      narration += line.slice(cursor) + "\n";
    }

    flush();
  };

  const blocks =
    /\x60\x60\x60[\s\S]*?\x60\x60\x60|<!--RHR-FOLD:([^>]+)-->\s*([\s\S]*?)\s*<!--\/RHR-FOLD-->|<(story_status|story_theater|story_options)>\s*([\s\S]*?)\s*<\/\3>/gi;

  let cursor = 0;

  for (const m of content.matchAll(blocks)) {
    const i = m.index!;
    plain(content.slice(cursor, i));

    const tag = (m[1] || m[3] || "").toLowerCase().trim();
    const body = m[2] ?? m[4] ?? m[0];

    const kinds = {
      story_status: "status",
      story_theater: "theater",
      story_options: "options"
    } as const;

    const kind = kinds[tag as keyof typeof kinds];

    add(
      kind || "rich",
      kind ? body : m[0],
      undefined,
      m[0]
    );

    cursor = i + m[0].length;
  }

  plain(content.slice(cursor));
  return parts;
}

export type RpField = {
  label: string;
  value: string;
};

export type RpStatusSection = {
  name?: string;
  fields: RpField[];
};

export function parseRpStatus(
  text: string,
  names: string[]
): RpStatusSection[] | null {
  if (
    !text.trim() ||
    (richMarkup.test(text) && /<[^>]+>|\x60\x60\x60/.test(text))
  ) {
    return null;
  }

  const sections: RpStatusSection[] = [{ fields: [] }];
  let current = sections[0];
  let field: RpField | undefined;

  const lines = text
    .replace(/\r\n/g, "\n")
    .split("\n")
    .flatMap(line =>
      line.split(/\s{2,}(?=[^｜|：:]{1,14}[｜|：:])/)
    );

  for (const raw of lines) {
    const line = raw
      .trim()
      .replace(/^[-•]\s*/, "")
      .replace(/^\*\*(.*?)\*\*$/, "$1");

    if (!line) continue;

    const heading = line.match(
      /^(?:【(?:角色[：:]\s*)?([^】]+)】|角色[：:]\s*(.+))$/
    );

    const name = (heading?.[1] || heading?.[2] || "").trim();

    if (names.includes(name)) {
      current = { name, fields: [] };
      sections.push(current);
      field = undefined;
      continue;
    }

    const row = line.match(/^([^｜|：:]{1,24})[｜|：:]\s*(.*)$/);

    if (row) {
      field = {
        label: row[1].trim().replace(/^\*\*|\*\*$/g, ""),
        value: row[2].trim()
      };

      current.fields.push(field);
    } else if (field) {
      field.value += (field.value ? "\n" : "") + line;
    } else {
      field = { label: "状态", value: line };
      current.fields.push(field);
    }
  }

  const result = sections
    .map(s => ({
      ...s,
      fields: s.fields.filter(f => f.value.trim())
    }))
    .filter(s => s.fields.length);

  return result.length ? result : null;
}

export function parseRpOptions(text: string): string[] {
  if (/<[^>]+>|\x60\x60\x60/.test(text)) return [];

  const options = text
    .split(/\r?\n/)
    .map(line =>
      line.trim()
        .replace(
          /^(?:[A-DＡ-Ｄ][.、：:）)]|[1-4１-４][.、：:）)]|[-•])\s*/,
          ""
        )
        .trim()
    )
    .filter(line =>
      line &&
      !/^(?:可选回应|回应建议|参考选项)[：:]?$/.test(line)
    );

  return [...new Set(options)].slice(0, 3);
}

export function parseRpScore(value: string): number | null {
  const match = value.trim().match(
    /^(\d{1,3})(?:\s*[%％]|\s*\/\s*100)?$/
  );

  if (!match) return null;

  const n = Number(match[1]);
  return n >= 0 && n <= 100 ? n : null;
}

export const RP_COLORS = [
  "#A64D64",
  "#62549B",
  "#32748B",
  "#557A63",
  "#9A6D43",
  "#586F9E",
  "#A15E88",
  "#62777D"
];

export const RP_USER_COLOR = "#EBD9DF";

export function safeRpColor(
  value: string | undefined,
  fallback: string
): string {
  return value && /^#[0-9a-f]{6}$/i.test(value)
    ? value
    : fallback;
}

export function rpContrast(color: string): string {
  const rgb = [1, 3, 5]
    .map(i => parseInt(color.slice(i, i + 2), 16) / 255)
    .map(c =>
      c <= 0.04045
        ? c / 12.92
        : ((c + 0.055) / 1.055) ** 2.4
    );

  return .2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2] > .179
    ? "#16181D"
    : "#FFFFFF";
}

export function addRpTag(
  tags: string | undefined,
  defaults: string,
  tag: string
): string {
  return [...new Set(
    ((tags?.trim() || defaults) + "," + tag)
      .split(",")
      .map(v => v.trim())
      .filter(Boolean)
  )].join(",");
}
