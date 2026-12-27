"use client";

import { Check, chipClass, Heading } from "@/components/owner/social/shareUi";
import { ADVERTISE_COPY as COPY, SHARE_SOCIAL_COPY, SOCIAL_POST_COPY } from "@/lib/promo/promoCopy";
import { POST_STYLE_IDS } from "@/lib/promo/posts/postTypes";
import {
  choiceProblem,
  fitChoice,
  frequenciesFor,
  starterChoice,
  type AdvertiseChoice,
  type AdvertiseChoices,
  type AdvertiseSubject,
} from "@/lib/social/advertiseChoices";
import type { AutopostTiming } from "@/lib/social/autopostSlots";

// "Change" on We'll advertise your games (docs/instagram-growth-plan.md Phase C4): which games, then how they are posted, for all
// of them or one. Under "All games" a change is made to each ticked game, so what they differ in otherwise stays.

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const TIMINGS: readonly AutopostTiming[] = ["day_before", "game_day", "both"];
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const hourLabel = (hour: number): string => `${hour % 12 === 0 ? 12 : hour % 12} ${hour < 12 ? "AM" : "PM"}`;
const selectClass = "min-h-11 w-full rounded-xl border border-ht-hairline bg-ht-elevated px-3 text-sm font-bold text-ht-primary";

const Chip = ({ on, disabled = false, onClick, children }: { on: boolean; disabled?: boolean; onClick: () => void; children: string }) => (
  <button type="button" aria-pressed={on} disabled={disabled} onClick={onClick} className={`${chipClass(on)} disabled:opacity-50`}>
    <span className="min-w-0 break-words">{children}</span>
    <Check on={on} />
  </button>
);

/** The games, ticked or not. */
export const SubjectTicks = ({
  subjects,
  choices,
  onToggle,
}: {
  subjects: readonly AdvertiseSubject[];
  choices: AdvertiseChoices;
  onToggle: (subject: AdvertiseSubject) => void;
}) => (
  <section className="space-y-2" aria-label={COPY.games}>
    <Heading>{COPY.games}</Heading>
    <div className="grid grid-cols-2 gap-2">
      {subjects.map((subject) => (
        <Chip key={subject.key} on={Boolean(choices[subject.key])} onClick={() => onToggle(subject)}>
          {subject.label}
        </Chip>
      ))}
    </div>
  </section>
);

export const AdvertiseChoicesForm = ({
  subjects,
  choices,
  target,
  connected,
  onTarget,
  onChange,
  onToggle,
}: {
  subjects: readonly AdvertiseSubject[];
  choices: AdvertiseChoices;
  /** A subject key, or null for all of them. */
  target: string | null;
  connected: { instagram: boolean; facebook: boolean };
  onTarget: (key: string | null) => void;
  onChange: (choices: AdvertiseChoices) => void;
  onToggle: (subject: AdvertiseSubject) => void;
}) => {
  const ticked = subjects.filter((subject) => choices[subject.key]);
  const one = ticked.find((subject) => subject.key === target) ?? null;
  const inView = one ? [one] : ticked;
  const shown: AdvertiseChoice = inView.length > 0 ? choices[inView[0].key] : starterChoice("schedule");
  const scheduled = inView.some(({ kind }) => kind === "schedule");
  const kind = scheduled ? "schedule" : "game";
  const daily = shown.frequency === "daily_story";
  const differ = !one && new Set(ticked.map(({ key }) => JSON.stringify(choices[key]))).size > 1;

  const change = (patch: (choice: AdvertiseChoice) => AdvertiseChoice) =>
    onChange({ ...choices, ...Object.fromEntries(inView.map((subject) => [subject.key, fitChoice(subject.kind, patch(choices[subject.key]))])) });

  const slot = (format: "post" | "story") => {
    const value = shown[format];
    const name = COPY[format];
    return (
      <section key={format} className="space-y-2" aria-label={name}>
        <Chip on={value.on} disabled={(format === "story" && !shown.instagram) || daily} onClick={() => change((c) => ({ ...c, [format]: { ...c[format], on: !value.on } }))}>
          {name}
        </Chip>
        {value.on && scheduled && !daily ? (
          <div className="grid grid-cols-3 gap-2" role="group" aria-label={COPY.whenHeading(name)}>
            {TIMINGS.map((timing) => (
              <button
                key={timing}
                type="button"
                aria-pressed={value.timing === timing}
                onClick={() => change((c) => ({ ...c, [format]: { ...c[format], timing } }))}
                className={`${chipClass(value.timing === timing)} !justify-center text-center`}
              >
                {COPY.timings[timing]}
              </button>
            ))}
          </div>
        ) : null}
        {value.on ? (
          <select
            aria-label={COPY.time(name)}
            value={value.hour}
            onChange={(event) => change((c) => ({ ...c, [format]: { ...c[format], hour: Number(event.target.value) } }))}
            className={selectClass}
          >
            {HOURS.map((hour) => (
              <option key={hour} value={hour}>
                {hourLabel(hour)}
              </option>
            ))}
          </select>
        ) : null}
      </section>
    );
  };

  const problem = inView.length > 0 ? choiceProblem(shown) : null;

  return (
    <div className="space-y-5">
      <h3 data-step-heading className="ht-h2 outline-none">
        {COPY.choicesHeading}
      </h3>
      <SubjectTicks subjects={subjects} choices={choices} onToggle={onToggle} />

      {ticked.length === 0 ? (
        <p role="status" className="text-sm font-bold text-ht-muted">
          {COPY.pickGame}
        </p>
      ) : (
        <>
          {ticked.length > 1 ? (
            <section className="space-y-2" aria-label={COPY.forHeading}>
              <Heading>{COPY.forHeading}</Heading>
              <select aria-label={COPY.forHeading} value={one?.key ?? ""} onChange={(event) => onTarget(event.target.value || null)} className={selectClass}>
                <option value="">{COPY.allGames}</option>
                {ticked.map((subject) => (
                  <option key={subject.key} value={subject.key}>
                    {subject.label}
                  </option>
                ))}
              </select>
              {differ ? <p className="text-xs font-semibold text-ht-muted">{COPY.differ}</p> : null}
            </section>
          ) : null}

          <section className="space-y-2" aria-label={COPY.frequencyHeading}>
            <Heading>{COPY.frequencyHeading}</Heading>
            <div className="grid grid-cols-2 gap-2">
              {frequenciesFor(kind).map((frequency) => (
                <Chip
                  key={frequency}
                  on={shown.frequency === frequency}
                  disabled={frequency === "daily_story" && !shown.instagram}
                  // A Story every day leaves the Post off; coming back from it turns the Post on again.
                  onClick={() => change((c) => ({ ...c, frequency, post: { ...c.post, on: c.post.on || c.frequency === "daily_story" } }))}
                >
                  {COPY.frequencies[frequency]}
                </Chip>
              ))}
            </div>
            {!scheduled && shown.frequency === "weekly" ? (
              <select aria-label={COPY.day} value={shown.weekday} onChange={(event) => change((c) => ({ ...c, weekday: Number(event.target.value) }))} className={selectClass}>
                {DAYS.map((day, weekday) => (
                  <option key={day} value={weekday}>
                    {day}
                  </option>
                ))}
              </select>
            ) : null}
          </section>

          {slot("post")}
          {slot("story")}

          <section className="space-y-2" aria-label={COPY.where}>
            <Heading>{COPY.where}</Heading>
            <div className="grid grid-cols-2 gap-2">
              {(["instagram", "facebook"] as const).map((provider) => (
                <Chip key={provider} on={shown[provider]} disabled={!connected[provider]} onClick={() => change((c) => ({ ...c, [provider]: !shown[provider] }))}>
                  {SOCIAL_POST_COPY.providers[provider]}
                </Chip>
              ))}
            </div>
            <Chip on={shown.showPrize} onClick={() => change((c) => ({ ...c, showPrize: !shown.showPrize }))}>
              {COPY.prize}
            </Chip>
          </section>

          <section className="space-y-2" aria-label={COPY.look}>
            <Heading>{COPY.look}</Heading>
            <div className="grid grid-cols-2 gap-2">
              {(["mix", ...POST_STYLE_IDS] as const).map((style) => (
                <Chip key={style} on={shown.style === style} onClick={() => change((c) => ({ ...c, style }))}>
                  {style === "mix" ? COPY.mix : SHARE_SOCIAL_COPY.styles[style]}
                </Chip>
              ))}
            </div>
          </section>

          {problem ? (
            <p role="alert" className="text-sm font-bold text-ht-rose-300">
              {problem}
            </p>
          ) : null}
        </>
      )}
    </div>
  );
};
