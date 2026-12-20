import { useState, type RefObject } from "react";
import { skills, validateRequest, type RequestInput } from "@/lib/queue";

type Props = {
  dialog: RefObject<HTMLDialogElement | null>;
  saving: boolean;
  error: string;
  onSave: (input: RequestInput) => void;
};

export default function RequestForm({ dialog, saving, error, onSave }: Props) {
  const [validation, setValidation] = useState("");
  return (
    <dialog
      ref={dialog}
      aria-labelledby="new-title"
      onCancel={(e) => {
        if (saving) e.preventDefault();
      }}
      onClose={(e) => {
        e.currentTarget.querySelector("form")?.reset();
        setValidation("");
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fields = new FormData(e.currentTarget);
          const input = validateRequest({
            title: fields.get("title"),
            skill: fields.get("skill"),
            priority: Number(fields.get("priority")),
            effortPoints: Number(fields.get("effortPoints")),
          });
          if (typeof input === "string") return setValidation(input);
          setValidation("");
          onSave(input);
        }}
      >
        <h2 id="new-title">New request</h2>
        <label>
          Title
          <input
            name="title"
            required
            minLength={3}
            maxLength={120}
            placeholder="Describe the issue"
          />
        </label>
        <label>
          Priority
          <select name="priority" defaultValue="2">
            <option value="1">P1 · High</option>
            <option value="2">P2 · Medium</option>
            <option value="3">P3 · Low</option>
          </select>
        </label>
        <label>
          Required skill
          <select name="skill">
            {skills.map((skill) => (
              <option value={skill} key={skill}>
                {skill.toUpperCase()}
              </option>
            ))}
          </select>
        </label>
        <label>
          Effort points
          <input
            name="effortPoints"
            type="number"
            min="1"
            max="5"
            required
            defaultValue="1"
          />
        </label>
        {(validation || error) && (
          <div className="error" role="alert">
            {validation || error}
          </div>
        )}
        <div className="actions">
          <button
            type="button"
            disabled={saving}
            onClick={() => dialog.current?.close()}
          >
            Cancel
          </button>
          <button className="primary" disabled={saving}>
            {saving ? "Saving…" : "Add request"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
