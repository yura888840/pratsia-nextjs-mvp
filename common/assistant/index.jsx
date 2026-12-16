"use client";

import { useEffect, useRef, useState } from "react";
import { translate } from "../i18n/index.js";
import { maxMessageLength } from "./contract.js";
import styles from "./assistant.module.css";

function Emblem() {
  return (
    <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <path d="M29 15a12.5 12.5 0 0 1-17 14L5 31l2-7A12.5 12.5 0 0 1 19 5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M27 1q1 7 8 8-7 1-8 8-1-7-8-8 7-1 8-8" fill="#ffda79"/>
      <path d="M11 18h.1m5.4 0h.1m5.4 0h.1" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/>
    </svg>
  );
}

export function Assistant() {
  const [open, setOpen] = useState(false);
  const launcher = useRef(null);

  function close() {
    setOpen(false);
    requestAnimationFrame(() => launcher.current?.focus({ preventScroll: true }));
  }

  return (
    <div className={styles.widget}>
      <button type="button" ref={launcher} className={styles.launcher}
        aria-expanded={open} aria-haspopup="dialog"
        aria-label={open ? translate("assistant.close") : translate("assistant.open")}
        onClick={open ? close : () => setOpen(true)}>
        {open ? <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
          <path d="m5 9 7 7 7-7" fill="none" stroke="currentColor" strokeWidth="2.5"/>
        </svg> : <Emblem />}
      </button>
      {open && <Conversation onClose={close} />}
    </div>
  );
}

function Conversation({ onClose }) {
  const [sessionId, setSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(null);
  const active = useRef(null);
  const input = useRef(null);
  const log = useRef(null);

  async function request(payload) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setFailed(null);
    const starting = payload.action === "start";
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
      });
      if (!response.ok) throw new Error("Chat unavailable");
      const data = await response.json();
      const value = starting ? data.sessionId : data.reply;
      if (typeof value !== "string" || !value.trim()) throw new Error("Invalid chat response");
      if (controller.signal.aborted) return;
      if (starting) setSessionId(value);
      else setMessages(previous => [...previous, { text: value }]);
    } catch {
      if (!controller.signal.aborted) setFailed(payload);
    } finally {
      if (!controller.signal.aborted) {
        active.current = null;
        setBusy(false);
      }
    }
  }

  useEffect(() => {
    input.current.focus({ preventScroll: true });
    request({ action: "start" });
    return () => {
      active.current?.abort();
      active.current = null;
    };
  }, []);

  useEffect(() => {
    log.current.scrollTop = log.current.scrollHeight;
  }, [messages, busy, failed]);

  function send(event) {
    event.preventDefault();
    const message = draft.trim();
    if (!sessionId || !message || busy || failed || active.current) return;
    setMessages(previous => [...previous, { mine: true, text: message }]);
    setDraft("");
    input.current.focus();
    request({ action: "message", sessionId, message });
  }

  return (
    <section className={styles.panel} role="dialog" aria-labelledby="assistant-name"
      onKeyDown={event => {
        if (event.key === "Escape" && !event.nativeEvent.isComposing) onClose();
      }}>
      <header className={styles.header}>
        <Emblem />
        <div><strong id="assistant-name">{translate("assistant.name")}</strong>
          <div>{translate("assistant.role")}</div>
        </div>
        <button type="button" aria-label={translate("assistant.close")} onClick={onClose}>
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M6 18 18 6" stroke="currentColor" strokeWidth="2" />
          </svg>
        </button>
      </header>
      <div className={styles.log} role="log" ref={log} tabIndex={0}>
        {sessionId && <p>{translate("assistant.hello")}</p>}
        {messages.map(({ mine, text }, index) =>
          <p key={index} className={mine ? styles.mine : undefined}>{text}</p>
        )}
        {busy && <small>{sessionId ? translate("assistant.waiting") : translate("assistant.start")}</small>}
        {failed && <div role="alert">{translate("assistant.error")}
          <button type="button" onClick={() => {
            input.current.focus();
            request(failed);
          }}>{translate("assistant.retry")}</button>
        </div>}
      </div>
      <form className={styles.form} onSubmit={send}>
        <input ref={input} value={draft} maxLength={maxMessageLength} autoComplete="off"
          placeholder={translate("assistant.placeholder")} aria-label={translate("assistant.placeholder")}
          onChange={event => setDraft(event.target.value)} />
        <button disabled={!sessionId || busy || !!failed || !draft.trim()} aria-label={translate("assistant.send")}>
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 20V4m-7 7 7-7 7 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </button>
      </form>
      <small className={styles.hint}>{translate("assistant.hint")}</small>
    </section>
  );
}
