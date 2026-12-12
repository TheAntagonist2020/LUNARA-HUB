import React, { useEffect, useState } from 'react';
import { Copy, Pencil } from 'lucide-react';
import { SocialPost } from '../../types';
import { isSampleId } from '../../data/sample';
import { PlatformIcon, platformLabel } from '../PlatformIcon';
import { BillingRow, Button, LetterBoard, Modal, SampleTag, StatusLine } from '../ui';
import { PostActions, STATUS_WORD, SendButtons, SendStatus, copyCounter, copyLength, copyText, filmTitleOf, formatPlan } from './parts';

// The copy check: the saved text of one post, on the letter board, before
// it goes out. It shows the text and the real character count. It does not
// imitate how a platform draws a post, and it shows no handle, badge or
// reaction count: the Hub has none of them.

type CopyState = 'idle' | 'copied' | 'failed';

// A saved address as a link. 44px tall on a touch screen.
function UrlLink({ url }: { url: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="t-code break-all inline-flex items-center pointer-coarse:min-h-11 underline decoration-1 underline-offset-[3px] decoration-current/40 hover:decoration-current"
    >
      {url}
    </a>
  );
}

interface PostPreviewProps {
  post: SocialPost;
  actions: PostActions;
  onClose: () => void;
}

export function PostPreview({ post, actions, onClose }: PostPreviewProps) {
  const [copyState, setCopyState]: [CopyState, (next: CopyState) => void] = useState('idle');
  const [imageFailed, setImageFailed]: [boolean, (next: boolean) => void] = useState(false);

  // A new post on the board starts clean.
  useEffect(() => {
    setCopyState('idle');
    setImageFailed(false);
  }, [post.id]);

  const title = filmTitleOf(post);
  const platform = platformLabel(post.platform);
  const { limit, over, count } = copyLength(post.platform, post.content);
  const tags = post.hashtags ?? [];

  const handleCopy = async () => {
    const done = await copyText(post.content);
    setCopyState(done ? 'copied' : 'failed');
  };

  return (
    <Modal
      onClose={onClose}
      label={`Copy check · ${platform}`}
      title={title || 'Post with no film named'}
      footer={
        <>
          <Button
            variant="plain"
            size="sm"
            icon={<Pencil aria-hidden className="w-3.5 h-3.5" />}
            onClick={() => {
              onClose();
              actions.onEdit(post);
            }}
          >
            Edit the post
          </Button>
          <SendButtons post={post} actions={actions} className="flex-col-reverse items-stretch sm:flex-row sm:items-center" />
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <BillingRow
            size="sm"
            items={[
              {
                role: 'Platform',
                value: (
                  <span className="inline-flex items-center gap-1.5">
                    <PlatformIcon platform={post.platform} className="w-3.5 h-3.5" />
                    {platform}
                  </span>
                ),
              },
              { role: 'Planned for', value: formatPlan(post) || 'No date' },
              { role: 'State', value: STATUS_WORD[post.status] ?? post.status },
            ]}
          />
          {isSampleId(post.id) && <SampleTag />}
        </div>

        <LetterBoard
          label="Post copy"
          meta={copyCounter(post.platform, post.content)}
          footer={
            <>
              <Button variant="navy" size="sm" icon={<Copy aria-hidden className="w-3.5 h-3.5" />} onClick={handleCopy}>
                Copy the text
              </Button>
              <span role="status" className="t-label text-ground/75">
                {copyState === 'copied' && 'Copied'}
                {copyState === 'failed' && 'Not copied. Select the text and copy it by hand.'}
              </span>
            </>
          }
        >
          <p className="t-read text-ground whitespace-pre-wrap break-words">{post.content}</p>
        </LetterBoard>

        {over > 0 && limit !== null && (
          <StatusLine
            tone="warn"
            word="Too long"
            detail={`${platform} takes ${limit.toLocaleString()} characters. This copy counts as ${count.toLocaleString()}: ${over.toLocaleString()} over.`}
          />
        )}

        <SendStatus post={post} actions={actions} />

        <BillingRow
          stacked
          size="sm"
          valueFace="text"
          items={[
            { role: 'Tags', value: tags.length > 0 ? tags.join(' ') : null },
            { role: 'Link', value: post.articleUrl ? <UrlLink url={post.articleUrl} /> : null },
            { role: 'Image link', value: post.mediaUrl ? <UrlLink url={post.mediaUrl} /> : null },
          ]}
        />

        {post.mediaUrl && !imageFailed && (
          <figure>
            <img
              src={post.mediaUrl}
              alt={title ? `Image saved with the post for ${title}` : 'Image saved with the post'}
              referrerPolicy="no-referrer"
              loading="lazy"
              onError={() => setImageFailed(true)}
              className="block max-h-64 w-auto max-w-full border border-rule"
            />
          </figure>
        )}
        {post.mediaUrl && imageFailed && <StatusLine tone="warn" word="No picture" detail="The image link did not load here." />}

        <p className="t-meta text-muted">
          This is the text as saved. The Hub does not imitate how {platform} draws a post. A send to Typefully carries the copy only: tags and
          the image link stay in the Hub.
        </p>
      </div>
    </Modal>
  );
}
