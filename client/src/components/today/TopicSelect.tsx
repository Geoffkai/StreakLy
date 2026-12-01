import { INPUT } from "../ui/classes";
import type { Topic } from "./shared";

type Props = {
  id: string;
  label: string;
  topics: Topic[];
  value: string;
  onChange: (topicId: string) => void;
  hideLabel?: boolean;
  autoFocus?: boolean;
};

export default function TopicSelect({ id, label, topics, value, onChange, hideLabel, autoFocus }: Props) {
  // topics come sorted by subject, so neighbours with the same subject form one group
  const groups: { subjectId: string; subjectName: string; topics: Topic[] }[] = [];
  for (const topic of topics) {
    const last = groups[groups.length - 1];
    if (last && last.subjectId === topic.subject_id) last.topics.push(topic);
    else
      groups.push({
        subjectId: topic.subject_id,
        subjectName: topic.subject_name,
        topics: [topic],
      });
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <label htmlFor={id} className={hideLabel ? "sr-only" : "text-sm font-bold"}>
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required
        autoFocus={autoFocus}
        className={`${INPUT} cursor-pointer`}
      >
        <option value="" disabled>
          Choose a topic
        </option>
        {groups.map((group) => (
          <optgroup key={group.subjectId} label={group.subjectName}>
            {group.topics.map((topic) => (
              <option key={topic.topic_id} value={topic.topic_id}>
                {topic.topic_name}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </div>
  );
}
