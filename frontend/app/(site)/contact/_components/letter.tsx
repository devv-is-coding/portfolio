"use client";

import Link from "next/link";
import { type CSSProperties, type FormEvent, useActionState, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { SiteButton } from "@/components/site/site-button";
import { Tile } from "@/components/site/tile";
import { useHumanCheck } from "@/hooks/use-human-check";
import { useIdempotencyKey } from "@/hooks/use-idempotency-key";
import { cn } from "@/lib/cn";
import { PHONE_QUERY } from "@/lib/screen";
import { SITE } from "@/lib/site";
import { type ContactState, type ContactValues, sendMessage } from "../_lib/actions";
import { ANY_TOPIC_HINT, letterProblem, type NeededField, TOPICS } from "../_lib/letter";
import styles from "./letter.module.css";

// Limits from the API (ContactMessageCreate), so the browser catches them first.
const MAX = { name: 150, email: 255, message: 5000 } as const;
const EMPTY: ContactValues = { name: "", email: "", subject: "", message: "" };
const ALERT = "letter-problem";
// Longer first names than this would make the thanks too small to read.
const LONG_NAME = 24;
const NO_CHECK =
  "The spam check didn't finish. If it shows a box, tick it, then press Send again. If it doesn't, a content blocker may stop it: write to my email address instead.";

// What was typed stays while the visitor looks around the site.
let remembered = EMPTY;

type LetterState = Exclude<ContactState, { status: "sent" }> | { status: "sent"; name: string; email: string };

/** The contact form as a letter that has already begun. After one is sent, a word of thanks. */
export function Letter() {
  // A new key starts a fresh letter: empty, with a key of its own.
  const [round, setRound] = useState(0);
  const startOver = useCallback(() => setRound((now) => now + 1), []);
  return <OneLetter key={round} isAnother={round > 0} onStartOver={startOver} />;
}

function valuesOf(form: FormData): ContactValues {
  const typed = (name: keyof ContactValues) => String(form.get(name) ?? "");
  return { name: typed("name"), email: typed("email"), subject: typed("subject"), message: typed("message") };
}

function OneLetter({ isAnother, onStartOver }: { isAnother: boolean; onStartOver: () => void }) {
  const form = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState(remembered);
  // What is missing is said on sending, then kept up to date.
  const [hasAsked, setHasAsked] = useState(false);
  // One key per letter: a second try after an error whose request did get through isn't
  // stored or emailed twice.
  const idempotency = useIdempotencyKey();
  const checkBox = useRef<HTMLDivElement>(null);
  const human = useHumanCheck(checkBox);
  const [state, action, isPending] = useActionState<LetterState, FormData>(
    async (_previous, data) => {
      idempotency.attach(data);
      const typed = valuesOf(data);
      if (!(await human.attach(data))) {
        return { status: "failed", error: NO_CHECK, fieldErrors: {}, values: typed };
      }
      try {
        const result = await sendMessage({ status: "idle" }, data);
        if (result.status !== "sent") {
          human.renew();
          return result;
        }
        human.stop();
        remembered = EMPTY;
        return { status: "sent", name: typed.name.trim(), email: typed.email.trim() };
      } catch {
        // The connection dropped: keep the text and its key, so sending again is safe even if
        // the first try reached the server.
        human.renew();
        return { status: "failed", error: "The connection dropped while sending. Check it and press Send again.", fieldErrors: {}, values: typed };
      }
    },
    { status: "idle" },
  );

  function remember() {
    if (form.current) {
      remembered = valuesOf(new FormData(form.current));
      setValues(remembered);
    }
  }

  // The visitor may have typed before the page was running.
  useLayoutEffect(remember, []);
  useEffect(() => {
    if (isAnother) {
      focusOn(form.current, "name");
    }
  }, [isAnother]);

  const problem = hasAsked ? letterProblem(values) : null;
  const failed = state.status === "failed" ? state : null;

  /** React sends the letter when this lets it through. */
  function check(event: FormEvent) {
    const found = letterProblem(values);
    if (found || isPending) {
      event.preventDefault();
    }
    if (found) {
      setHasAsked(true);
      focusOn(form.current, found.fields[0]);
    } else {
      human.start();
    }
  }

  if (state.status === "sent") {
    return <Thanks name={state.name} email={state.email} onStartOver={onStartOver} />;
  }

  const hint = TOPICS.find(({ value }) => value === values.subject)?.hint ?? ANY_TOPIC_HINT;
  const wrong = (field: NeededField) =>
    problem?.fields.includes(field) || (!problem && failed?.fieldErrors[field]) ? { "aria-invalid": true, "aria-describedby": ALERT } : {};
  return (
    <Tile as="div" tone="gold" className={styles.letter}>
      <h1 className="sr-only">Get in touch</h1>
      <form ref={form} action={action} onSubmit={check} onInput={remember} onFocus={human.start} noValidate>
        <div className={styles.dear}>
          <p className={styles.hi}>Hi {SITE.name.split(" ")[0]},</p>
          <p className={styles.open}>{SITE.availability}</p>
        </div>
        <div className={styles.first}>
          <p className={styles.phrase}>
            <label htmlFor="letter-name">
              I&apos;m<span className="sr-only"> (your name)</span>
            </label>
            <input id="letter-name" name="name" placeholder="your name" autoComplete="name" maxLength={MAX.name} defaultValue={values.name} {...wrong("name")} />
          </p>
          <fieldset className={styles.phrase}>
            <legend>and I&apos;m writing about</legend>
            {TOPICS.map(({ value, label }) => (
              <label key={value} className={styles.topic}>
                <input type="radio" name="subject" value={value} defaultChecked={values.subject === value} />
                <span>{label}</span>
              </label>
            ))}
          </fieldset>
        </div>
        <div className={styles.sheet}>
          <textarea name="message" aria-label="Your message" placeholder={hint} maxLength={MAX.message} defaultValue={values.message} {...wrong("message")} />
        </div>
        <p className={styles.phrase}>
          <label htmlFor="letter-email">
            Write back to me at<span className="sr-only"> (your email)</span>
          </label>
          <input
            id="letter-email"
            name="email"
            type="email"
            placeholder="your email"
            autoComplete="email"
            maxLength={MAX.email}
            defaultValue={values.email}
            {...wrong("email")}
          />
        </p>
        {/* Spam trap: hidden from people and screen readers, filled in by bots. */}
        <div aria-hidden="true" className="sr-only">
          <label htmlFor="letter-website">Leave this empty</label>
          <input id="letter-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
        </div>
        <div ref={checkBox} className={styles.check} data-shown={human.needsVisitor || undefined} />
        <div className={styles.send}>
          <SiteButton type="submit" aria-disabled={isPending}>
            {isPending ? "Sending…" : "Send message"}
          </SiteButton>
          <p id={ALERT} role="alert" className={styles.problem}>
            {problem?.text ?? (failed && !isPending && [failed.error, ...Object.values(failed.fieldErrors)].join(" "))}
          </p>
          <p className={styles.fine}>
            I use your details only to reply to you, and delete the message after 12 months. <Link href="/privacy" prefetch={false}>
              Privacy policy
            </Link>
          </p>
        </div>
      </form>
    </Tile>
  );
}

function focusOn(form: HTMLFormElement | null, field: NeededField | undefined) {
  const element = field && form?.elements.namedItem(field);
  if (element instanceof HTMLElement) {
    element.focus();
  }
}

/** Takes the focus, so it is in view and read out, and nobody can miss that it worked. */
function Thanks({ name, email, onStartOver }: { name: string; email: string; onStartOver: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = box.current;
    element?.focus({ preventScroll: true });
    if (matchMedia(PHONE_QUERY).matches) {
      window.scrollTo(0, 0);
    }
    // Next.js keeps a page that was left, hidden: whoever comes back finds a new letter.
    return () => {
      if (element?.isConnected && !element.checkVisibility()) {
        onStartOver();
      }
    };
  }, [onStartOver]);
  const first = name.split(/\s+/)[0] ?? "";
  const thanks = first.length > LONG_NAME ? "Thank you." : `Thanks, ${first}.`;
  return (
    <div ref={box} tabIndex={-1} className={styles.focus}>
      {/* rr-block: the sender's name and address stay out of Plerdy's replays. */}
      <Tile as="div" tone="gold" className={cn(styles.sent, "rr-block")}>
        <h1 className={styles.hi} style={{ "--letters": thanks.length } as CSSProperties}>
          {thanks}
        </h1>
        <div>
          <p className={styles.phrase}>Your message is sent.</p>
          <p className={styles.open}>I read every message myself and reply to {email}.</p>
          <div className={styles.buttons}>
            <SiteButton onClick={onStartOver}>Write another message</SiteButton>
            <SiteButton href="/projects" tone="line">
              See the projects
            </SiteButton>
          </div>
        </div>
      </Tile>
    </div>
  );
}
