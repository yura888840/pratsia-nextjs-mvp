"use client";
import { useState, useRef } from "react";
import { categories } from "../../common/articles/categories.js";
import { translate as t } from "../../common/i18n/index.js";
import { pasteWord } from "./paste.js";

export function Editor({ article }) {
  const editor = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function send(command) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/articles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(command),
      });
      if (response.ok) {
        window.location.assign("/admin/articles");
        return;
      }
      setError(
        t(
          response.status === 409
            ? "articles.duplicate"
            : response.status === 400
              ? "articles.invalid"
              : "articles.failed",
        ),
      );
    } catch {
      setError(t("articles.failed"));
    }
    setBusy(false);
  }
  function save(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    send({
      ...data,
      action: "save",
      id: article?.id,
      published: !!data.published,
      html: editor.current.innerHTML,
    });
  }
  return (
    <form className="story-form" onSubmit={save}>
      <label>
        {t("articles.title")}
        <input
          name="title"
          defaultValue={article?.title}
          maxLength={180}
          required
        />
      </label>
      <div className="story-row">
        <label>
          {t("articles.category")}
          <select name="category" defaultValue={article?.category}>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("articles.slug")}
          <input
            name="slug"
            placeholder="yak-sklasty-reziume"
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            maxLength={120}
            required
            defaultValue={article?.slug}
          />
        </label>
      </div>
      <label>
        {t("articles.description")}
        <textarea
          name="description"
          rows={3}
          maxLength={320}
          required
          defaultValue={article?.description}
        />
      </label>
      <div>
        <p>{t("articles.word")}</p>
        <div className="story-actions">
          {[
            "bold",
            "italic",
            "underline",
            "insertUnorderedList",
            "insertOrderedList",
            "h2",
            "p",
          ].map((cmd) => (
            <button
              key={cmd}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                editor.current.focus();
                if (["h2", "p"].includes(cmd))
                  document.execCommand("formatBlock", false, cmd);
                else document.execCommand(cmd);
              }}
            >
              {t("articles." + cmd)}
            </button>
          ))}
        </div>
        <div
          role="textbox"
          aria-multiline="true"
          aria-label={t("articles.body")}
          className="story-body"
          ref={editor}
          contentEditable
          suppressContentEditableWarning
          onPaste={pasteWord}
          onDrop={(e) => e.preventDefault()}
          dangerouslySetInnerHTML={{ __html: article?.html ?? "" }}
        />
      </div>
      <label>
        <input
          type="checkbox"
          name="published"
          defaultChecked={!!article?.published_at}
        />{" "}
        {t("articles.publish")}
      </label>
      {error && <p role="alert">{error}</p>}
      <div className="story-actions">
        <button className="primary" disabled={busy}>
          {t("articles.save")}
        </button>
        {article && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (confirm(t("articles.confirm")))
                send({ action: "delete", id: article.id });
            }}
          >
            {t("articles.delete")}
          </button>
        )}
      </div>
    </form>
  );
}
