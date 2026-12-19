import { useState } from "react";
import PostingPanel from "../components/PostingPanel";

export default function PostingPage() {
  const [title, setTitle] = useState("");
  const [jd, setJd] = useState("");
  return (
    <div className="rise">
      <h1 className="text-[32px] font-semibold tracking-tight">Job posting</h1>
      <p className="mb-6 text-muted">Turn rough notes into a clear, inclusive posting and see where to publish it.</p>
      <div className="glass p-6">
        <label htmlFor="pt" className="mb-1.5 block text-sm font-medium">Job role title</label>
        <input id="pt" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Senior Frontend Developer" className="field mb-4" />
        <label htmlFor="pj" className="mb-1.5 block text-sm font-medium">Rough job description</label>
        <textarea id="pj" value={jd} onChange={(e) => setJd(e.target.value)} rows={7} placeholder="Paste notes or an old JD. Bullet points are fine." className="field mb-5 resize-y" />
        <PostingPanel title={title} jd={jd} />
      </div>
    </div>
  );
}
