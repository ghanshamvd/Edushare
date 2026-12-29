"use client";
import "./contact.css";
import { useState } from "react";
import { Mail, MessageCircle } from "lucide-react";
import { message } from "@/lib/model";
const client = async () => (await import("@/lib/browser")).browser();
export function Contact() {
  const [status, notify] = useState(""),
    [busy, set] = useState(false);
  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    set(true);
    try {
      const { error } = await (
        await client()
      )
        .from("feedback")
        .insert(Object.fromEntries(f));
      if (error) throw error;
      notify("Thank you. Your message has been submitted to EduShare.");
      form.reset();
    } catch (e) {
      notify(message(e));
    } finally {
      set(false);
    }
  }
  return (
    <div className="help-page">
      <div>
        <h1>Contact us</h1>
        <p>
          Need help with a file or have an idea for EduShare? Reach Ghansham
          Deore directly or leave a message.
        </p>
        <a
          href="https://wa.me/917841886091"
          target="_blank"
          rel="noopener noreferrer"
        >
          <MessageCircle /> WhatsApp · 7841886091
        </a>
        <a href="mailto:ghansham123216@gmail.com">
          <Mail /> ghansham123216@gmail.com
        </a>
      </div>
      <form onSubmit={send} className="panel form-stack">
        <h2>Grievances & suggestions</h2>
        <label>
          Your name
          <input name="name" required maxLength={80} />
        </label>
        <label>
          Reply email
          <input name="email" required type="email" maxLength={254} />
        </label>
        <label>
          Topic
          <select name="kind">
            <option>Grievance</option>
            <option>Suggestion</option>
            <option>Question</option>
          </select>
        </label>
        <label>
          Message
          <textarea
            required
            name="body"
            minLength={8}
            maxLength={2000}
            rows={5}
            placeholder="Include the resource link if relevant."
          />
        </label>
        <small>Only EduShare admins can read your submission.</small>
        <button className="button primary" disabled={busy}>
          {busy ? "Sending…" : "Submit message"}
        </button>
        {status && <p role="status">{status}</p>}
      </form>
    </div>
  );
}
