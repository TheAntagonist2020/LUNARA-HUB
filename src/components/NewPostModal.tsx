import React, { useId, useState } from 'react';
import { SocialPost, PlatformType, PostStatus } from '../types';
import { useHubHealth } from '../data/hub';
import { PlatformIcon, platformLabel } from './PlatformIcon';
import { Button, Chip, Field, Kicker, Modal } from './ui';
import { PLATFORMS, STATUS_ORDER, STATUS_WORD, copyCounter, copyLength } from './planner/parts';

// The post dialog: write a new social post, or edit one. The post is
// saved in this browser. Saving sends nothing and schedules nothing: the
// date and the state are the owner's own plan.

interface NewPostModalProps {
  postToEdit?: SocialPost | null;
  onSave: (postData: Partial<SocialPost>) => void;
  onClose: () => void;
}

/** A date as a datetime-local value, in local time: "2026-12-12T21:30". */
function toLocalInput(date: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}T${two(date.getHours())}:${two(date.getMinutes())}`;
}

/** The planned time of the post being edited. A new post starts two hours from now. */
function startTime(post?: SocialPost | null): string {
  const saved = post?.scheduledTime ? new Date(post.scheduledTime) : null;
  if (saved && !Number.isNaN(saved.getTime())) return toLocalInput(saved);
  return toLocalInput(new Date(Date.now() + 3600000 * 2));
}

export function NewPostModal({ postToEdit, onSave, onClose }: NewPostModalProps) {
  const [filmTitle, setFilmTitle] = useState(postToEdit?.filmTitle || '');
  const [platform, setPlatform] = useState<PlatformType>(postToEdit?.platform || 'twitter');
  const [content, setContent] = useState(postToEdit?.content || '');
  const [scheduledTime, setScheduledTime] = useState(() => startTime(postToEdit));
  const [status, setStatus] = useState<PostStatus>(postToEdit?.status || 'scheduled');
  const [mediaUrl, setMediaUrl] = useState(postToEdit?.mediaUrl || '');
  const [articleUrl, setArticleUrl] = useState(postToEdit?.articleUrl || '');
  const [hashtagsStr, setHashtagsStr] = useState(postToEdit?.hashtags ? postToEdit.hashtags.join(', ') : '#LunaraFilm, #Cinephile');
  const [timeError, setTimeError] = useState('');

  const formId = useId();
  const platformLabelId = useId();
  const { health } = useHubHealth();
  const site = health?.integrations?.wordpressSite || '';

  // A post saved with a platform outside the usual five keeps it.
  const choices: PlatformType[] = PLATFORMS.includes(platform) ? PLATFORMS : [...PLATFORMS, platform];
  const { over, limit } = copyLength(platform, content);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;

    const planned = new Date(scheduledTime);
    if (Number.isNaN(planned.getTime())) {
      setTimeError('Pick a date and a time.');
      return;
    }

    const hashtags = hashtagsStr
      .split(',')
      .map((h: string) => h.trim())
      .filter((h: string) => h.length > 0);

    onSave({
      ...(postToEdit ? { id: postToEdit.id } : {}),
      filmTitle: filmTitle || undefined,
      platform,
      content,
      scheduledTime: planned.toISOString(),
      status,
      mediaUrl: mediaUrl || undefined,
      articleUrl: articleUrl || undefined,
      hashtags,
    });
    onClose();
  };

  return (
    <Modal
      onClose={onClose}
      label="Planner"
      title={postToEdit ? 'Edit the post' : 'New post'}
      footer={
        <>
          <Button variant="plain" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="gold" type="submit" form={formId}>
            Save the post
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={handleSubmit} className="space-y-4">
        <p className="t-meta text-muted">
          The post is saved in this browser. Saving sends nothing and schedules nothing. Send the copy to Typefully from the Planner.
        </p>

        <Field
          label="Film or topic"
          type="text"
          value={filmTitle}
          onChange={(e: any) => setFilmTitle(e.target.value)}
          placeholder="The film this post is about"
        />

        <div role="group" aria-labelledby={platformLabelId}>
          <Kicker as="div" tone="muted" id={platformLabelId} className="mb-1.5">
            Platform
          </Kicker>
          <div className="flex flex-wrap gap-1.5">
            {choices.map((pf) => (
              <Chip
                key={pf}
                selected={platform === pf}
                onClick={() => setPlatform(pf)}
                icon={<PlatformIcon platform={pf} mono={platform === pf} className="w-4 h-4" />}
              >
                {platformLabel(pf)}
              </Chip>
            ))}
          </div>
        </div>

        <Field
          as="textarea"
          label="Post copy"
          required
          rows={5}
          value={content}
          onChange={(e: any) => setContent(e.target.value)}
          placeholder="Write the post"
          counter={copyCounter(platform, content)}
          hint={over > 0 && limit !== null ? `${platformLabel(platform)} takes ${limit.toLocaleString()} characters. This copy is ${over.toLocaleString()} over.` : undefined}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field
            label="Planned for"
            type="datetime-local"
            value={scheduledTime}
            onChange={(e: any) => {
              setScheduledTime(e.target.value);
              setTimeError('');
            }}
            error={timeError || undefined}
            hint="Your own plan. The Hub does not post at this time."
          />
          <Field
            as="select"
            label="State"
            value={status}
            onChange={(e: any) => setStatus(e.target.value as PostStatus)}
            hint="A label in the Hub. It sends nothing."
          >
            {STATUS_ORDER.map((s) => (
              <option key={s} value={s}>
                {STATUS_WORD[s]}
              </option>
            ))}
          </Field>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field
            label="Image link"
            type="text"
            inputMode="url"
            value={mediaUrl}
            onChange={(e: any) => setMediaUrl(e.target.value)}
            placeholder="https://"
            hint="Official art only. Kept as a link."
          />
          <Field
            label={site ? `Link on ${site}` : 'Link on the site'}
            type="text"
            inputMode="url"
            value={articleUrl}
            onChange={(e: any) => setArticleUrl(e.target.value)}
            placeholder="https://"
          />
        </div>

        <Field
          label="Hashtags"
          type="text"
          value={hashtagsStr}
          onChange={(e: any) => setHashtagsStr(e.target.value)}
          hint="Put a comma between two tags. Tags stay in the Hub: a send to Typefully carries the copy only."
        />
      </form>
    </Modal>
  );
}
