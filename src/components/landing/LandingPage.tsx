"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { getAccessToken } from "@/lib/auth";
import {
  ArrowRightIcon,
  ChatIcon,
  PaperPlaneIcon,
  PhoneCallIcon,
} from "@/icons";
import ConversationDemo from "./ConversationDemo";
import styles from "./landing.module.css";

const steps = [
  {
    Icon: PaperPlaneIcon,
    title: "Reach buyers on WhatsApp",
    body: "Upload your customer list and send a property introduction to each buyer.",
  },
  {
    Icon: ChatIcon,
    title: "Answer questions with AI",
    body: "EstateFlow uses your property details to reply about pricing, availability and more.",
  },
  {
    Icon: PhoneCallIcon,
    title: "Know who to call first",
    body: "See interested buyers at the top of your inbox, with the conversation ready for your call.",
  },
];

const questions = [
  [
    "Who is EstateFlow for?",
    "Real estate agents and sales teams who use WhatsApp to share listings, answer buyer questions and arrange site visits.",
  ],
  [
    "What happens if a buyer goes quiet?",
    "EstateFlow checks for pending follow-ups every six hours and keeps each buyer’s history in your inbox.",
  ],
  [
    "How does EstateFlow rank buyers?",
    "AI looks for signs of interest in each conversation, such as a buyer asking to visit a property. As replies come in, EstateFlow updates the lead’s stage and priority.",
  ],
];

function GetStarted() {
  return (
    <Link className={styles.primary} href="/signup">
      Get started <ArrowRightIcon aria-hidden />
    </Link>
  );
}

export default function LandingPage() {
  const router = useRouter();
  const demo = useRef<HTMLDivElement>(null);
  const [replay, setReplay] = useState(0);

  useEffect(() => {
    if (getAccessToken()) router.replace("/dashboard");
  }, [router]);

  function playDemo() {
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    demo.current?.scrollIntoView({
      block: "nearest",
      behavior: reduced ? "instant" : "smooth",
    });
    demo.current?.focus({ preventScroll: true });
    setReplay((value) => value + 1);
  }

  return (
    <div className={styles.page}>
      <header className={styles.wrap}>
        <div className={styles.brand}>
          <span className={styles.mark} aria-hidden>
            <i />
            <i />
            <i />
          </span>
          EstateFlow
        </div>
        <nav aria-label="Explore EstateFlow">
          <a href="#workflow">How it works</a>
          <a href="#faq">FAQ</a>
        </nav>
        <div className={styles.account}>
          <Link href="/signin">Sign in</Link>
          <GetStarted />
        </div>
      </header>
      <main>
        <section className={styles.hero}>
          <div className={styles.photo}>
            <Image
              src="/images/estate-villa.webp"
              alt=""
              fill
              preload
              unoptimized
            />
          </div>
          <div className={styles.wrap}>
            <div className={styles.copy}>
              <p className={styles.label}>AI for real estate teams</p>
              <h1>
                Turn WhatsApp
                <br />
                enquiries into
                <br />
                <em>site visits.</em>
              </h1>
              <p className={styles.intro}>
                EstateFlow answers property questions on WhatsApp, follows up
                with buyers and shows your team who’s ready for a call.
              </p>
              <div className={styles.actions}>
                <GetStarted />
                <button onClick={playDemo}>
                  <span aria-hidden />
                  Watch demo
                </button>
              </div>
            </div>
            <div
              ref={demo}
              tabIndex={-1}
              className={styles.preview}
              role="region"
              aria-label="Example WhatsApp conversation"
            >
              <ConversationDemo replay={replay} />
            </div>
          </div>
        </section>
        <section
          id="workflow"
          className={styles.wrap}
          aria-labelledby="workflow-heading"
        >
          <h2 id="workflow-heading" className={styles.label}>
            How it works
          </h2>
          <div className={styles.steps}>
            {steps.map(({ Icon, title, body }) => (
              <article key={title}>
                <span>
                  <Icon aria-hidden />
                </span>
                <h3>{title}</h3>
                <p>{body}</p>
              </article>
            ))}
          </div>
        </section>
        <section id="faq" className={styles.wrap}>
          <h2>Frequently asked questions</h2>
          <div>
            {questions.map(([question, answer]) => (
              <details key={question}>
                <summary>{question}</summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <footer className={styles.wrap}>
        <span>© {new Date().getFullYear()} Agility AI · EstateFlow</span>
        <nav aria-label="Legal">
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
        </nav>
      </footer>
    </div>
  );
}
